import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import qrcode from "qrcode-terminal";
import { loadTelegramCredentials } from "../config";
import { createUnauthenticatedTelegramClient } from "../telegram/client";

async function main(): Promise<void> {
  const credentials = loadTelegramCredentials();
  const { client, session } = createUnauthenticatedTelegramClient(credentials);
  const input = createInterface({ input: stdin, output: stdout });

  try {
    await client.connect();
    await client.signInUserWithQrCode(credentials, {
      qrCode: async ({ token, expires }) => {
        const loginUrl = `tg://login?token=${token.toString("base64url")}`;

        console.clear();
        console.log("Scan this QR code in Telegram:");
        console.log("Settings -> Devices -> Link Desktop Device\n");
        qrcode.generate(loginUrl, { small: true });
        console.log(`\nThis QR code expires at ${new Date(expires * 1000).toLocaleTimeString()}.`);
        console.log("It will refresh automatically if necessary.\n");
      },
      password: async (hint) =>
        process.env.TELEGRAM_2FA_PASSWORD ??
        input.question(`Telegram 2FA password${hint ? ` (${hint})` : ""}: `),
      onError: async (error) => {
        console.error("Telegram authentication failed:", error.message);
        return true;
      },
    });

    const sessionValue = session.save();

    if (!sessionValue) {
      throw new Error("Telegram returned an empty session.");
    }

    console.log("\nAuthentication succeeded.");
    console.log("Store this value securely as TELEGRAM_SESSION:\n");
    console.log(sessionValue);
  } finally {
    input.close();
    await client.disconnect();
  }
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
