import {mkdir,copyFile,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const source = fileURLToPath(new URL('../',import.meta.url));
const output = fileURLToPath(new URL('./public/',import.meta.url));
const extensions = /\.(html|js|css|svg|png|jpe?g|webp|woff2|pdf)$/i;
let count = 0;
async function copy(path) {
  await mkdir(join(output,path),{recursive:true});
  for (const f of await readdir(join(source,path),{withFileTypes:true})) {
    const file = join(path,f.name);
    if (f.name.startsWith('.')) continue;
    if (f.isDirectory()) await copy(file);
    else if (f.isFile() && extensions.test(file)) {
      await copyFile(join(source,file),join(output,file));
      count++;
    }
  }
}
for (const folder of ['applications','assets','de','es','fr','machines','pt','resources','rfq','systems']) await copy(folder);
for (const name of ['index.html','robots.txt','sitemap.xml']) await copyFile(join(source,name),join(output,name));
await writeFile(join(output,'_routes.json'),JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
console.log('Pages public assets:',count+3);
