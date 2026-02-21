import { Buffer } from 'buffer';
import * as process from 'process';
import 'react-native-get-random-values';

if (typeof global.Buffer === 'undefined') {
  global.Buffer = Buffer;
}

if (typeof global.process === 'undefined') {
  // @ts-ignore
  global.process = process;
}
