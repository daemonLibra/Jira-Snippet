// Published die Extension im Chrome Web Store per Service Account.
// Env:
//   CHROME_EXTENSION_ID        - Item-ID aus dem Developer Dashboard
//   GCP_SERVICE_ACCOUNT_KEY - Inhalt des Service-Account-Key-JSON (GitHub Secret)
//   ZIP_PATH                   - Pfad zum Chrome-ZIP
//   PUBLISH_TARGET             - optional, z. B. "trustedTesters" (default: "default")
const fs = require('fs');
const { JWT } = require('google-auth-library');

const EXTENSION_ID = process.env.CHROME_EXTENSION_ID;
const ZIP_PATH = process.env.ZIP_PATH;
const PUBLISH_TARGET = process.env.PUBLISH_TARGET || 'default';
const PUBLISH_ONLY = process.env.PUBLISH_ONLY === 'true';

async function main() {
  const credentials = JSON.parse(process.env.GCP_SERVICE_ACCOUNT_KEY);
  const client = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ['https://www.googleapis.com/auth/chromewebstore'],
  });
  const token = await client.getAccessToken();
  if (!token.token) throw new Error('Kein Access Token vom Service Account erhalten');

  if (!PUBLISH_ONLY) {
    const zip = fs.readFileSync(ZIP_PATH);

    // 1) Upload (multipart)
    const boundary = '----jira-snippet-' + Date.now();
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/zip\r\n\r\n`),
      zip,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const uploadRes = await fetch(
      `https://www.googleapis.com/upload/chromewebstore/v1.1/items/${EXTENSION_ID}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token.token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
          'Content-Length': body.length,
        },
        body,
      }
    );
    if (!uploadRes.ok) throw new Error('Upload failed: ' + uploadRes.status + ' ' + await uploadRes.text());
    const uploadJson = await uploadRes.json();
    console.log('Upload OK, uploadState:', uploadJson.uploadState, '| neue Version:', uploadJson.item && uploadJson.item.version);
  } else {
    console.log('PUBLISH_ONLY=true - Upload wird uebersprungen');
  }

  // 2) Publish
  const publishRes = await fetch(
    `https://www.googleapis.com/chromewebstore/v1.1/items/${EXTENSION_ID}/publish?publishTarget=${PUBLISH_TARGET}`,
    { method: 'POST', headers: { Authorization: `Bearer ${token.token}`, 'Content-Length': '0' } }
  );
  if (!publishRes.ok) throw new Error('Publish failed: ' + publishRes.status + ' ' + await publishRes.text());
  console.log('Publish OK (target=' + PUBLISH_TARGET + '):', JSON.stringify(await publishRes.json()));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
