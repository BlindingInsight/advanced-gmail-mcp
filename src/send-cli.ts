/** Send a plain-text message to an account's own address. */
import { getAccounts } from './config.js';
import { searchMessages, sendMessage } from './gmail/client.js';

function usage(): never {
  console.error('usage: npx tsx src/send-cli.ts --account <alias> --to-self --subject <subject> [--skip-if-sent]');
  process.exit(2);
}

function parse(argv: string[]): { account: string; subject: string; skipIfSent: boolean } {
  let account = '';
  let subject = '';
  let toSelf = false;
  let skipIfSent = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--account' && i + 1 < argv.length) account = argv[++i];
    else if (argv[i] === '--subject' && i + 1 < argv.length) subject = argv[++i];
    else if (argv[i] === '--to-self') toSelf = true;
    else if (argv[i] === '--skip-if-sent') skipIfSent = true;
    else usage();
  }
  if (!account || !subject || !toSelf) usage();
  if (/[\r\n]/.test(subject)) throw new Error('subject must not contain CR or LF');
  return { account, subject, skipIfSent };
}

async function main(): Promise<void> {
  const { account, subject, skipIfSent } = parse(process.argv.slice(2));
  const body = await new Promise<string>((resolve, reject) => {
    let input = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => { input += chunk; });
    process.stdin.on('end', () => resolve(input));
    process.stdin.on('error', reject);
  });
  const trimmedBody = body.trim();
  if (!trimmedBody) throw new Error('message body from stdin is empty');
  const resolved = getAccounts().find(candidate => candidate.alias === account);
  if (!resolved) throw new Error(`Unknown account alias: "${account}"`);
  if (skipIfSent) {
    try {
      const sent = await searchMessages({
        account: resolved.alias,
        query: `in:sent subject:"${subject.replace(/"/g, '\\"')}"`,
        maxResults: 20,
      });
      if (sent.some(message => message.subject === subject)) return;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`skip-if-sent check failed: ${detail}; sending anyway`);
    }
  }
  await sendMessage({ account: resolved.alias, to: resolved.email, subject, body: trimmedBody });
}

main().catch((error: unknown) => {
  console.error(`send failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
