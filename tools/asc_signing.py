#!/usr/bin/env python3
"""Make (or remove) a temporary App Store signing certificate and provisioning profile
through the App Store Connect API, so GitHub's Mac runner can sign the iPhone app
without a Mac or a registered test device.

  python3 asc_signing.py setup  <out_dir>   -> out_dir/dist.p12, out_dir/profile.mobileprovision, out_dir/ids.json
  python3 asc_signing.py cleanup <out_dir>  -> deletes the certificate and profile made by setup

Needs env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (the .p8 file), P12_PASSWORD.
"""
import base64, json, os, sys, time, urllib.request, urllib.error

import jwt  # pyjwt
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID

API = "https://api.appstoreconnect.apple.com/v1"
BUNDLE = "org.bcilfoundation.live"
PROFILE_NAME = "BCIL Foundation CI App Store"


def token():
    key = open(os.environ["ASC_KEY_PATH"]).read()
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 1000, "aud": "appstoreconnect-v1"},
                      key, algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode()
        print(f"{method} {path} -> {e.code}: {msg[:800]}", file=sys.stderr)
        raise


def setup(out):
    os.makedirs(out, exist_ok=True)
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    csr = (x509.CertificateSigningRequestBuilder()
           .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "BCIL Foundation CI"),
                                    x509.NameAttribute(NameOID.EMAIL_ADDRESS, "bcilfound@gmail.com")]))
           .sign(key, hashes.SHA256()))
    csr_pem = csr.public_bytes(serialization.Encoding.PEM).decode()

    cert = call("POST", "/certificates", {"data": {"type": "certificates", "attributes": {
        "certificateType": "DISTRIBUTION", "csrContent": csr_pem}}})["data"]
    cert_id = cert["id"]
    ids = {"certificate": cert_id}
    json.dump(ids, open(f"{out}/ids.json", "w"))
    der = base64.b64decode(cert["attributes"]["certificateContent"])
    x = x509.load_der_x509_certificate(der)

    pw = os.environ["P12_PASSWORD"].encode()
    enc = (serialization.PrivateFormat.PKCS12.encryption_builder().kdf_rounds(50000)
           .key_cert_algorithm(pkcs12.PBES.PBESv1SHA1And3KeyTripleDESCBC).hmac_hash(hashes.SHA1()).build(pw))
    open(f"{out}/dist.p12", "wb").write(pkcs12.serialize_key_and_certificates(b"BCIL Foundation CI", key, x, None, enc))

    bundles = call("GET", f"/bundleIds?filter[identifier]={BUNDLE}&limit=20")["data"]
    bundle_id = next(b["id"] for b in bundles if b["attributes"]["identifier"] == BUNDLE)

    # Remove an older CI profile with the same name, so the name stays unique.
    for p in call("GET", f"/profiles?filter[name]={urllib.request.quote(PROFILE_NAME)}&limit=50")["data"]:
        call("DELETE", f"/profiles/{p['id']}")

    prof = call("POST", "/profiles", {"data": {"type": "profiles",
        "attributes": {"name": PROFILE_NAME, "profileType": "IOS_APP_STORE"},
        "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bundle_id}},
                          "certificates": {"data": [{"type": "certificates", "id": cert_id}]}}}})["data"]
    ids["profile"] = prof["id"]
    json.dump(ids, open(f"{out}/ids.json", "w"))
    open(f"{out}/profile.mobileprovision", "wb").write(base64.b64decode(prof["attributes"]["profileContent"]))
    print("certificate", cert_id, "profile", prof["id"], prof["attributes"].get("uuid"))


def cleanup(out):
    try:
        ids = json.load(open(f"{out}/ids.json"))
    except FileNotFoundError:
        return
    for kind in ("profile", "certificate"):
        if ids.get(kind):
            try:
                call("DELETE", f"/{kind}s/{ids[kind]}")
                print("deleted", kind, ids[kind])
            except Exception:
                pass


if __name__ == "__main__":
    {"setup": setup, "cleanup": cleanup}[sys.argv[1]](sys.argv[2])
