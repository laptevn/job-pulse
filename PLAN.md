We're developing Telegram bot notifying when a job is posted in some Telegram groups.
1. Create skeleton project for AWS Lambda function that will be scheduled to be run at 4 a.m. GMT.
Use Serverless Framework and hello world handler for now. Add npm tasks to build and deploy.
2. Lambda should search for provided keywords via Telegram search API.
Search is required only for messages posted the previous day. Log the number of messages found.
3. Lambda should use OpenAI Decisions API to filter messages containing job description in IT field.
4. Lambda should send final messages to Telegram channel like a bot. Guide me how to create such a bot and channel.
The format of each sending message should be
- short preview
- link to original message in Telegram
