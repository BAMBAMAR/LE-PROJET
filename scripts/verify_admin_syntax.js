const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('admin.html', 'utf8');
const scriptMatches = html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi);

let scriptIdx = 0;
let hasError = false;

for (const match of scriptMatches) {
  scriptIdx++;
  const scriptContent = match[1];
  if (!scriptContent.trim()) continue;

  try {
    new vm.Script(scriptContent, { filename: `admin.html-script-${scriptIdx}` });
    console.log(`✅ Script #${scriptIdx} parsed without errors (${scriptContent.length} chars).`);
  } catch (err) {
    console.error(`❌ Syntax Error in Script #${scriptIdx}: ${err.message}`);
    console.error(err.stack);
    hasError = true;
  }
}

if (!hasError) {
  console.log('🎉 All scripts in admin.html are syntactically VALID!');
} else {
  process.exit(1);
}
