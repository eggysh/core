/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
import assert from 'node:assert/strict'
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign as cryptoSign,
} from 'node:crypto'
import test from 'node:test'
import {
  assertSafeBackofficeStaffStorePath,
  buildBackendDockerignoreContent,
} from '../../src/backend-preset.ts'
import {
  buildTotpSetupPayload,
  buildWellKnownWebAuthnPayload,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  hashRecoveryCode,
  provisionAuthMfaSecrets,
  verifyAndConsumeRecoveryCode,
  verifyTotpCode,
  verifyWebAuthnAuthenticationResponse,
  verifyWebAuthnRegistrationResponse,
} from '../../src/mfa-webauthn.ts'

function cborUint(major: number, n: number): Buffer {
  const hi = major << 5
  if (n < 24) return Buffer.from([hi | n])
  if (n < 256) return Buffer.from([hi | 24, n])
  const b = Buffer.alloc(3)
  b[0] = hi | 25
  b.writeUInt16BE(n, 1)
  return b
}

function cborBytes(buf: Buffer): Buffer {
  return Buffer.concat([cborUint(2, buf.length), buf])
}

function cborText(s: string): Buffer {
  const b = Buffer.from(s, 'utf8')
  return Buffer.concat([cborUint(3, b.length), b])
}

function cborInt(n: number): Buffer {
  return n >= 0 ? cborUint(0, n) : cborUint(1, -1 - n)
}

function buildAttestationObject(authData: Buffer): Buffer {
  return Buffer.concat([
    cborUint(5, 3),
    cborText('fmt'),
    cborText('none'),
    cborText('attStmt'),
    cborUint(5, 0),
    cborText('authData'),
    cborBytes(authData),
  ])
}

function buildClientDataBase64Url(params: {
  type: 'webauthn.create' | 'webauthn.get'
  challenge: string
  origin: string
  crossOrigin?: boolean
  topOrigin?: string
}): string {
  return Buffer.from(JSON.stringify(params), 'utf8').toString('base64url')
}

test('WebAuthn registration and authentication verify real ES256, Ed25519, and RS256 cryptographic signatures and enforce expectedUserHandle', () => {
  const rpId = 'eggy.example'
  const origin = 'https://app.eggy.example'
  const rpIdHash = createHash('sha256').update(rpId, 'utf8').digest()
  const ownerHandle = Buffer.from('user_owner_01', 'utf8').toString('base64url')
  const otherHandle = Buffer.from('user_other_02', 'utf8').toString('base64url')

  // 1. ES256 (-7) full registration + authentication + strict expectedUserHandle enforcement
  {
    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
    const jwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string }
    const credIdBytes = randomBytes(32)
    const credId = credIdBytes.toString('base64url')
    const coseKey = Buffer.concat([
      cborUint(5, 5),
      cborInt(1),
      cborInt(2),
      cborInt(3),
      cborInt(-7),
      cborInt(-1),
      cborInt(1),
      cborInt(-2),
      cborBytes(Buffer.from(jwk.x, 'base64url')),
      cborInt(-3),
      cborBytes(Buffer.from(jwk.y, 'base64url')),
    ])
    const signCount0 = Buffer.alloc(4)
    signCount0.writeUInt32BE(1, 0)
    const aaguid = Buffer.alloc(16, 0x2a)
    const credLen = Buffer.alloc(2)
    credLen.writeUInt16BE(credIdBytes.length, 0)
    // Flags: UP=0x01 | UV=0x04 | BE=0x08 | BS=0x10 | AT=0x40 = 0x5d
    const regAuthData = Buffer.concat([
      rpIdHash,
      Buffer.from([0x5d]),
      signCount0,
      aaguid,
      credLen,
      credIdBytes,
      coseKey,
    ])
    const regChallenge = randomBytes(32).toString('base64url')
    const regVerified = verifyWebAuthnRegistrationResponse({
      credential: {
        id: credId,
        rawId: credId,
        type: 'public-key',
        transports: ['internal', 'hybrid', 'invalid-transport'],
        response: {
          clientDataJSON: buildClientDataBase64Url({
            type: 'webauthn.create',
            challenge: regChallenge,
            origin,
          }),
          attestationObject: buildAttestationObject(regAuthData).toString('base64url'),
        },
      },
      expectedChallenge: regChallenge,
      expectedOrigin: [origin],
      expectedRpId: rpId,
    })

    assert.equal(regVerified.credentialId, credId)
    assert.equal(regVerified.coseAlgorithm, -7)
    assert.equal(regVerified.signCount, 1)
    assert.equal(regVerified.deviceType, 'multiDevice')
    assert.equal(regVerified.backedUp, true)
    assert.equal(regVerified.userVerified, true)
    assert.deepEqual(regVerified.transports, ['internal', 'hybrid'])

    const authChallenge = randomBytes(32).toString('base64url')
    const authClientData = buildClientDataBase64Url({
      type: 'webauthn.get',
      challenge: authChallenge,
      origin,
    })
    const signCount2 = Buffer.alloc(4)
    signCount2.writeUInt32BE(2, 0)
    const getAuthData = Buffer.concat([rpIdHash, Buffer.from([0x1d]), signCount2])
    const signedPayload = Buffer.concat([
      getAuthData,
      createHash('sha256').update(Buffer.from(authClientData, 'base64url')).digest(),
    ])
    const derSig = cryptoSign('sha256', signedPayload, privateKey)

    const assertionOk = verifyWebAuthnAuthenticationResponse({
      credential: {
        id: credId,
        rawId: credId,
        type: 'public-key',
        response: {
          clientDataJSON: authClientData,
          authenticatorData: getAuthData.toString('base64url'),
          signature: derSig.toString('base64url'),
          userHandle: ownerHandle,
        },
      },
      expectedChallenge: authChallenge,
      expectedOrigin: origin,
      expectedRpId: rpId,
      storedCredential: regVerified,
      expectedUserHandle: ownerHandle,
      requireUserVerification: true,
    })
    assert.equal(assertionOk.newSignCount, 2)
    assert.equal(assertionOk.userVerified, true)
    assert.equal(assertionOk.backedUp, true)

    // C-09 / P1-09: Missing, null, empty, whitespace, non-string, or mismatched userHandle MUST be rejected when expectedUserHandle is set
    for (const badHandle of [undefined, null, '', '   ', 12345, otherHandle]) {
      assert.throws(
        () =>
          verifyWebAuthnAuthenticationResponse({
            credential: {
              id: credId,
              rawId: credId,
              type: 'public-key',
              response: {
                clientDataJSON: authClientData,
                authenticatorData: getAuthData.toString('base64url'),
                signature: derSig.toString('base64url'),
                ...(badHandle !== undefined ? { userHandle: badHandle } : {}),
              },
            },
            expectedChallenge: authChallenge,
            expectedOrigin: origin,
            expectedRpId: rpId,
            storedCredential: regVerified,
            expectedUserHandle: ownerHandle,
          }),
        /userHandle/
      )
    }

    // Empty expectedUserHandle string must also fail closed instead of skipping validation
    assert.throws(
      () =>
        verifyWebAuthnAuthenticationResponse({
          credential: {
            id: credId,
            rawId: credId,
            type: 'public-key',
            response: {
              clientDataJSON: authClientData,
              authenticatorData: getAuthData.toString('base64url'),
              signature: derSig.toString('base64url'),
              userHandle: ownerHandle,
            },
          },
          expectedChallenge: authChallenge,
          expectedOrigin: origin,
          expectedRpId: rpId,
          storedCredential: regVerified,
          expectedUserHandle: '',
        }),
      /expectedUserHandle/
    )

    // Explicit allowMissingUserHandle: true permits null/omitted userHandle for legacy non-resident CTAP1 keys,
    // while still rejecting empty-string or mismatched userHandle
    const legacyU2fOk = verifyWebAuthnAuthenticationResponse({
      credential: {
        id: credId,
        rawId: credId,
        type: 'public-key',
        response: {
          clientDataJSON: authClientData,
          authenticatorData: getAuthData.toString('base64url'),
          signature: derSig.toString('base64url'),
          userHandle: null,
        },
      },
      expectedChallenge: authChallenge,
      expectedOrigin: origin,
      expectedRpId: rpId,
      storedCredential: regVerified,
      expectedUserHandle: ownerHandle,
      allowMissingUserHandle: true,
    })
    assert.equal(legacyU2fOk.newSignCount, 2)

    assert.throws(
      () =>
        verifyWebAuthnAuthenticationResponse({
          credential: {
            id: credId,
            rawId: credId,
            type: 'public-key',
            response: {
              clientDataJSON: authClientData,
              authenticatorData: getAuthData.toString('base64url'),
              signature: derSig.toString('base64url'),
              userHandle: otherHandle,
            },
          },
          expectedChallenge: authChallenge,
          expectedOrigin: origin,
          expectedRpId: rpId,
          storedCredential: regVerified,
          expectedUserHandle: ownerHandle,
          allowMissingUserHandle: true,
        }),
      /userHandle does not match/
    )

    // Signature counter regression (incoming <= previous when non-zero) MUST reject cloned authenticator
    assert.throws(
      () =>
        verifyWebAuthnAuthenticationResponse({
          credential: {
            id: credId,
            rawId: credId,
            type: 'public-key',
            response: {
              clientDataJSON: authClientData,
              authenticatorData: getAuthData.toString('base64url'),
              signature: derSig.toString('base64url'),
              userHandle: ownerHandle,
            },
          },
          expectedChallenge: authChallenge,
          expectedOrigin: origin,
          expectedRpId: rpId,
          storedCredential: { ...regVerified, signCount: 2 },
          expectedUserHandle: ownerHandle,
        }),
      /counter regression/
    )

    // Tampered signature MUST fail cryptographic verification
    const tamperedSig = Buffer.from(derSig)
    tamperedSig[tamperedSig.length - 1]! ^= 0xff
    assert.throws(
      () =>
        verifyWebAuthnAuthenticationResponse({
          credential: {
            id: credId,
            rawId: credId,
            type: 'public-key',
            response: {
              clientDataJSON: authClientData,
              authenticatorData: getAuthData.toString('base64url'),
              signature: tamperedSig.toString('base64url'),
              userHandle: ownerHandle,
            },
          },
          expectedChallenge: authChallenge,
          expectedOrigin: origin,
          expectedRpId: rpId,
          storedCredential: regVerified,
          expectedUserHandle: ownerHandle,
        }),
      /signature verification failed/
    )
  }

  // 2. Ed25519 (-8) registration + authentication
  {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519')
    const jwk = publicKey.export({ format: 'jwk' }) as { x: string }
    const credIdBytes = randomBytes(24)
    const credId = credIdBytes.toString('base64url')
    const coseKey = Buffer.concat([
      cborUint(5, 4),
      cborInt(1),
      cborInt(1),
      cborInt(3),
      cborInt(-8),
      cborInt(-1),
      cborInt(6),
      cborInt(-2),
      cborBytes(Buffer.from(jwk.x, 'base64url')),
    ])
    const credLen = Buffer.alloc(2)
    credLen.writeUInt16BE(credIdBytes.length, 0)
    const regAuthData = Buffer.concat([
      rpIdHash,
      Buffer.from([0x45]),
      Buffer.alloc(4),
      Buffer.alloc(16),
      credLen,
      credIdBytes,
      coseKey,
    ])
    const regCh = randomBytes(32).toString('base64url')
    const reg = verifyWebAuthnRegistrationResponse({
      credential: {
        id: credId,
        rawId: credId,
        type: 'public-key',
        response: {
          clientDataJSON: buildClientDataBase64Url({
            type: 'webauthn.create',
            challenge: regCh,
            origin,
          }),
          attestationObject: buildAttestationObject(regAuthData).toString('base64url'),
        },
      },
      expectedChallenge: regCh,
      expectedOrigin: origin,
      expectedRpId: rpId,
    })
    assert.equal(reg.coseAlgorithm, -8)

    const authCh = randomBytes(32).toString('base64url')
    const clientData = buildClientDataBase64Url({
      type: 'webauthn.get',
      challenge: authCh,
      origin,
    })
    const getAuthData = Buffer.concat([rpIdHash, Buffer.from([0x05]), Buffer.alloc(4)])
    const sig = cryptoSign(
      null,
      Buffer.concat([
        getAuthData,
        createHash('sha256').update(Buffer.from(clientData, 'base64url')).digest(),
      ]),
      privateKey
    )
    const ok = verifyWebAuthnAuthenticationResponse({
      credential: {
        id: credId,
        rawId: credId,
        type: 'public-key',
        response: {
          clientDataJSON: clientData,
          authenticatorData: getAuthData.toString('base64url'),
          signature: sig.toString('base64url'),
          userHandle: ownerHandle,
        },
      },
      expectedChallenge: authCh,
      expectedOrigin: origin,
      expectedRpId: rpId,
      storedCredential: reg,
      expectedUserHandle: ownerHandle,
    })
    assert.equal(ok.newSignCount, 0)
  }

  // 3. RS256 (-257) registration + authentication
  {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicExponent: 65537,
    })
    const jwk = publicKey.export({ format: 'jwk' }) as { n: string; e: string }
    const credIdBytes = randomBytes(24)
    const credId = credIdBytes.toString('base64url')
    const coseKey = Buffer.concat([
      cborUint(5, 4),
      cborInt(1),
      cborInt(3),
      cborInt(3),
      cborInt(-257),
      cborInt(-1),
      cborBytes(Buffer.from(jwk.n, 'base64url')),
      cborInt(-2),
      cborBytes(Buffer.from(jwk.e, 'base64url')),
    ])
    const credLen = Buffer.alloc(2)
    credLen.writeUInt16BE(credIdBytes.length, 0)
    const regAuthData = Buffer.concat([
      rpIdHash,
      Buffer.from([0x45]),
      Buffer.alloc(4),
      Buffer.alloc(16),
      credLen,
      credIdBytes,
      coseKey,
    ])
    const regCh = randomBytes(32).toString('base64url')
    const reg = verifyWebAuthnRegistrationResponse({
      credential: {
        id: credId,
        rawId: credId,
        type: 'public-key',
        response: {
          clientDataJSON: buildClientDataBase64Url({
            type: 'webauthn.create',
            challenge: regCh,
            origin,
          }),
          attestationObject: buildAttestationObject(regAuthData).toString('base64url'),
        },
      },
      expectedChallenge: regCh,
      expectedOrigin: origin,
      expectedRpId: rpId,
    })
    assert.equal(reg.coseAlgorithm, -257)

    const authCh = randomBytes(32).toString('base64url')
    const clientData = buildClientDataBase64Url({
      type: 'webauthn.get',
      challenge: authCh,
      origin,
    })
    const getAuthData = Buffer.concat([rpIdHash, Buffer.from([0x05]), Buffer.alloc(4)])
    const sig = cryptoSign(
      'sha256',
      Buffer.concat([
        getAuthData,
        createHash('sha256').update(Buffer.from(clientData, 'base64url')).digest(),
      ]),
      privateKey
    )
    const ok = verifyWebAuthnAuthenticationResponse({
      credential: {
        id: credId,
        rawId: credId,
        type: 'public-key',
        response: {
          clientDataJSON: clientData,
          authenticatorData: getAuthData.toString('base64url'),
          signature: sig.toString('base64url'),
          userHandle: ownerHandle,
        },
      },
      expectedChallenge: authCh,
      expectedOrigin: origin,
      expectedRpId: rpId,
      storedCredential: reg,
      expectedUserHandle: ownerHandle,
    })
    assert.equal(ok.userVerified, true)
  }
})

test('TOTP replay guard, HMAC-SHA256 recovery codes, related origins, and BACKOFFICE_STAFF_STORE_PATH shell-expansion guards enforce fail-closed security', () => {
  const secret = generateTotpSecret()
  const setup = buildTotpSetupPayload({
    secret,
    accountName: 'owner@eggy.example',
    issuer: 'Eggy',
  })
  assert.ok(setup.otpauthUri.startsWith('otpauth://totp/'))
  assert.ok(setup.qrSvg.includes('<svg'))

  const nowMs = 1_766_900_000_000
  const code = generateTotpCode(secret, nowMs)
  const firstVerify = verifyTotpCode({ secret, code, nowMs })
  assert.equal(firstVerify.valid, true)
  assert.ok(typeof firstVerify.matchedStep === 'number')

  const replayed = verifyTotpCode({
    secret,
    code,
    nowMs,
    lastUsedStep: firstVerify.matchedStep,
  })
  assert.equal(replayed.valid, false)
  assert.equal(replayed.replayBlocked, true)

  const hmacKey = '0123456789abcdef0123456789abcdef'
  const codes = generateRecoveryCodes(4)
  assert.equal(codes.length, 4)
  const hashes = codes.map((c) => hashRecoveryCode(c, 'usr_1', hmacKey))
  const consumed = verifyAndConsumeRecoveryCode({
    rawCode: codes[1]!,
    userId: 'usr_1',
    storedHashes: hashes,
    secret: hmacKey,
  })
  assert.equal(consumed.valid, true)
  assert.equal(consumed.remainingHashes.length, 3)

  const wellKnown = buildWellKnownWebAuthnPayload({
    WEBAUTHN_RELATED_ORIGINS: 'https://eggy.sh,https://app.eggy.sh,http://localhost:3000',
    APP_URL: 'https://www.eggy.sh',
  } as unknown as NodeJS.ProcessEnv)
  assert.deepEqual(wellKnown.origins, [
    'https://eggy.sh',
    'https://app.eggy.sh',
    'https://www.eggy.sh',
  ])

  const provisioned = provisionAuthMfaSecrets({
    appName: 'acme-studio',
    customDomain: 'app.acme.example',
  })
  assert.ok(provisioned.AUTH_SECRET.length >= 32)
  assert.ok(provisioned.ENCRYPTION_MASTER_KEY.length >= 32)
  assert.equal(provisioned.WEBAUTHN_RP_ID, 'acme.example')

  assert.equal(
    assertSafeBackofficeStaffStorePath('./data/staff.json'),
    './data/staff.json'
  )
  assert.throws(
    () => assertSafeBackofficeStaffStorePath('$HOME/.eggy-staff.json'),
    /shell expansion/
  )
  assert.throws(
    () => assertSafeBackofficeStaffStorePath('`whoami`/staff.json'),
    /shell expansion/
  )
  assert.throws(
    () =>
      buildBackendDockerignoreContent({
        backofficeStaffStorePath: '${PWD}/staff.json',
      }),
    /shell expansion/
  )
})
