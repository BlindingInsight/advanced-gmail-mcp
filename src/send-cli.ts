/** Send a plain-text message to an account's own address. */
import { resolveAccount } from './config.js';
import { sendMessage } from './gmail/client.js';

function usage(): never {
  console.error('usage: npx tsx src/send-cli.ts --account <alias> --to-self --subject <subject>');
  process.exit(2);
}

function parse(argv: string[]): { account: string; subject: string } {
  let account = '';
  let subject = '';
  let toSelf = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--account' && i + 1 < argv.length) account = argv[++i];
    else if (argv[i] === '--subject' && i + 1 < argv.length) subject = argv[++i];
    else if (argv[i] === '--to-self') toSelf = true;
    else usage();
  }
  if (!account || !subject || !toSelf) usage();
  return { account, subject };
}

async function main(): Promise<void> {
  const { account, subject } = parse(process.argv.slice(2));
  const body = await new Promise<string>((resolve, reject) => {
    let input = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => { input += chunk; });
    process.stdin.on('end', () => resolve(input));
    process.stdin.on('error', reject);
  });
  if (!body) throw new Error('message body from stdin is empty');
  const resolved = resolveAccount(account);
  await sendMessage({ account: resolved.alias, to: resolved.email, subject, body });
}

main().catch((error: unknown) => {
  console.error(`send failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
