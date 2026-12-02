# Open feedback's envelope v3 (crm/site/feedback-seal.mjs): { v: 3, to: [{ fp, w }], i, c }, the AES-256-GCM key
# wrapped once per recipient with RSA-OAEP-SHA256. open_v3(private_key, payload) finds this key's entry by its
# encryption fingerprint (sha256 of the public key's SPKI, first 16 hex, as pki.sgit.ai) and returns the text.
# Used by crm/tools/drain-inbox.py. By cl-1.crm.vault-app@SovereignWebsite.dinis, 2 Dec 2026. Apache-2.0.
import base64, hashlib, json
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def enc_fp(public_key):
    der = public_key.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    return 'sha256:' + hashlib.sha256(der).hexdigest()[:16]

def envelope(payload):
    """The envelope dict from an appended payload (base64 of JSON), or from the JSON text itself; None if neither."""
    for f in (lambda p: json.loads(base64.b64decode(p)), lambda p: json.loads(p)):
        try:
            e = f(payload)
            if isinstance(e, dict): return e
        except Exception:
            pass
    return None

def open_v3(private_key, payload):
    env = payload if isinstance(payload, dict) else envelope(payload)
    if not env or env.get('v') != 3 or not isinstance(env.get('to'), list): raise ValueError('not a v3 envelope')
    me = enc_fp(private_key.public_key())
    mine = next((x for x in env['to'] if isinstance(x, dict) and x.get('fp') == me), None)
    if not mine: raise ValueError('not sealed to this key')
    key = private_key.decrypt(base64.b64decode(mine['w']), padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
    return AESGCM(key).decrypt(base64.b64decode(env['i']), base64.b64decode(env['c']), None).decode()
