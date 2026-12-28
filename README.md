# Job Pulse

Job Pulse is a scheduled AWS Lambda function for finding relevant Telegram job posts.

The current implementation searches public Telegram channel posts at 04:00 UTC every day, finds posts published during the previous UTC calendar day, uses the OpenAI Decisions API to retain IT job vacancies, and publishes each result to a Telegram channel.

## Prerequisites

- Node.js 24 or later
- AWS credentials configured for deployment

The project pins Serverless Framework 3.36.0. Its legacy configuration validator predates the `nodejs24.x` Lambda runtime and prints a warning, but the generated CloudFormation template and deployment package use `nodejs24.x` correctly.

## Telegram configuration

Create a Telegram application at [my.telegram.org/apps](https://my.telegram.org/apps), then export its credentials:

```sh
export TELEGRAM_API_ID=12345678
export TELEGRAM_API_HASH=your-api-hash
```

Authenticate the Telegram user once:

```sh
npm run telegram:auth
```

Open Telegram on your phone, go to **Settings -> Devices -> Link Desktop Device**, and scan the QR code shown in the terminal. Enter your Telegram 2FA password if requested. You can optionally provide it through `TELEGRAM_2FA_PASSWORD`.

The command prints a serialized session. Treat it like a password and store it as `TELEGRAM_SESSION`; the Lambda does not need the QR code or 2FA password.

Configure the session and search keywords:

```sh
export TELEGRAM_SESSION=your-serialized-session
export SEARCH_KEYWORDS='["typescript developer","node.js"]'
```

`SEARCH_KEYWORDS` must be a JSON array. Each full-text keyword uses a Telegram global-search allowance. The Lambda checks the remaining allowance and never authorizes Telegram Stars payments.

## OpenAI configuration

Create an API key in the [OpenAI dashboard](https://platform.openai.com/api-keys), then configure the Decisions API:

```sh
export OPENAI_API_KEY=your-openai-api-key
export OPENAI_MODEL=gpt-6-luna
export OPENAI_JOB_PROBABILITY_THRESHOLD=0.85
export OPENAI_MAX_POSTS=50
```

The Lambda sends the text of each unique Telegram result to the Decisions API. It keeps only posts classified as a specific IT job, freelance, or contract vacancy whose `true` choice probability meets `OPENAI_JOB_PROBABILITY_THRESHOLD`. Serverless defaults the threshold to `0.85`.

If Telegram returns more than `OPENAI_MAX_POSTS`, the Lambda logs an alert and classifies only the newest posts up to that limit. Serverless defaults the limit to `50`. Candidate profiles, job-seeking posts, courses, news, events, and generic career discussions are excluded.

## Telegram bot publishing

Create a bot and destination channel:

1. Open [@BotFather](https://t.me/BotFather), send `/newbot`, and follow its prompts. Save the token it returns as `TELEGRAM_BOT_TOKEN`.
2. Create the Telegram channel that should receive the job posts.
3. Open the channel settings, choose **Administrators**, add the new bot, and enable permission to post messages.
4. For a public channel, use its username with a leading `@` as `TELEGRAM_TARGET_CHAT_ID`, for example `@job_pulse`.
5. For a private channel, add the bot as an administrator, publish one temporary message in the channel, and run `curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/getUpdates"`. Use the negative number in `channel_post.chat.id`, normally beginning with `-100`, as `TELEGRAM_TARGET_CHAT_ID`.

Configure publishing:

```sh
export TELEGRAM_BOT_TOKEN=123456789:replace-with-your-bot-token
export TELEGRAM_TARGET_CHAT_ID=@job_pulse
export TELEGRAM_PREVIEW_LENGTH=300
```

Each outgoing message contains a whitespace-normalized preview followed by the original Telegram post link. `TELEGRAM_PREVIEW_LENGTH` must be between 20 and 3500 characters; Serverless defaults it to 300.

## Commands

Install dependencies:

```sh
npm install
```

Compile TypeScript into `dist/`:

```sh
npm run build
```

Build a Serverless deployment package locally:

```sh
npm run package
```

Build and deploy the service:

```sh
npm run deploy
```

The default AWS region is `us-east-1`. Override it with `AWS_REGION` or the Serverless `--region` option.
