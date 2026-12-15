import {spawn} from 'node:child_process';
import {parseArgs} from 'node:util';

const {values} = parseArgs({options: {port: {type: 'string', default: '3016'}}});
const port = String(Number(values.port));
if (!/^[0-9]{1,5}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) throw new Error('Invalid local port.');
const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', port],
  {stdio: 'inherit', env: {...process.env, DREAM_BACKEND_LOCAL: '1', DREAM_INTEGRATION_ORIGIN: 'http://127.0.0.1:' + port}});
next.on('exit', code => {process.exitCode = code || 0;});
