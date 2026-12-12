import {readFileSync} from 'node:fs';
import {background,path,write} from './bundle.mjs';

// Win32 icon containing the same 128 px PNG used in the plugin catalogue.
const png=readFileSync(path('publish/icon-128.png'));
const header=Buffer.alloc(22);
header.writeUInt16LE(1,2);
header.writeUInt16LE(1,4);
header[6]=header[7]=128;
header.writeUInt16LE(1,10);
header.writeUInt16LE(32,12);
header.writeUInt32LE(png.length,14);
header.writeUInt32LE(22,18);
write('out/manager-web/train.ico',Buffer.concat([header,png]));
write('out/manager-web/scene.html',background('windows'));
write('out/manager-web/panel.html',background('windows-panel'));
