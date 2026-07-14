#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Forbidden patterns that should not appear in UI or services (except in shared queries)
const forbiddenPatterns = [
  {
    pattern: 'calculateTotalLatePayments',
    message: 'calculateTotalLatePayments function found. Use canonical database views instead.',
    excludePaths: ['packages/api/src/lib/queries/arrears.ts', 'scripts/check-canonical.js']
  },
  {
    pattern: 'isTenantLate',
    message: 'isTenantLate function found. Use canonical database views instead.',
    excludePaths: ['packages/api/src/lib/queries/arrears.ts', 'scripts/check-canonical.js']
  },
  {
    pattern: 'currently_paid_up_date.*arrears|arrears.*currently_paid_up_date',
    message: 'currently_paid_up_date field found for arrears. Use canonical database views instead.',
    excludePaths: ['packages/api/src/lib/queries/arrears.ts', 'scripts/check-canonical.js']
  }
];

// Direct table access patterns for arrears (more specific)
const directTablePatterns = [
  {
    pattern: '\.from\([\'"]RENT_rent_periods[\'"]\).*late|late.*\.from\([\'"]RENT_rent_periods[\'"]\)',
    message: 'Direct .from() call to RENT_rent_periods table found for arrears. Use canonical database views instead.',
    excludePaths: ['packages/api/src/lib/queries/arrears.ts', 'packages/api/src/database.types.ts', 'packages/api/src/services/rentPeriods.ts', 'packages/api/src/lib/allocatePayment.ts', 'scripts/check-canonical.js']
  },
  {
    pattern: '\.from\([\'"]RENT_payments[\'"]\).*late|late.*\.from\([\'"]RENT_payments[\'"]\)',
    message: 'Direct .from() call to RENT_payments table found for arrears. Use canonical database views instead.',
    excludePaths: ['packages/api/src/lib/queries/arrears.ts', 'packages/api/src/database.types.ts', 'packages/api/src/services/payments.ts', 'packages/api/src/lib/allocatePayment.ts', 'packages/api/src/lib/collections.ts', 'scripts/check-canonical.js']
  }
];

function getAllFiles(dir, extensions = ['.ts', '.tsx', '.js', '.jsx']) {
  let results = [];
  const list = fs.readdirSync(dir);
  
  for (const file of list) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat && stat.isDirectory()) {
      // Skip node_modules and other common directories
      if (!['node_modules', '.next', 'dist', 'build', 'out', '.git'].includes(file)) {
        results = results.concat(getAllFiles(filePath, extensions));
      }
    } else if (extensions.some(ext => file.endsWith(ext))) {
      // Skip the check script itself
      if (!filePath.includes('check-canonical.js')) {
        results.push(filePath);
      }
    }
  }
  
  return results;
}

function checkFile(filePath, patterns) {
  const content = fs.readFileSync(filePath, 'utf8');
  const issues = [];
  
  for (const { pattern, message, excludePaths } of patterns) {
    // Check if this file should be excluded
    const shouldExclude = excludePaths.some(excludePath => 
      filePath.includes(excludePath) || filePath.endsWith(excludePath)
    );
    
    if (shouldExclude) {
      continue;
    }
    
    // Check for pattern
    const regex = new RegExp(pattern, 'g');
    let match;
    while ((match = regex.exec(content)) !== null) {
      const lineNumber = content.substring(0, match.index).split('\n').length;
      issues.push({
        file: filePath,
        line: lineNumber,
        message: message,
        pattern: pattern
      });
    }
  }
  
  return issues;
}

function main() {
  console.log('🔍 Checking for canonical arrears usage violations...\n');
  
  const rootDir = process.cwd();
  const allFiles = getAllFiles(rootDir);
  
  let totalIssues = 0;
  const allIssues = [];
  
  // Check forbidden patterns
  for (const file of allFiles) {
    const issues = checkFile(file, forbiddenPatterns);
    allIssues.push(...issues);
    totalIssues += issues.length;
  }
  
  // Check direct table access patterns
  for (const file of allFiles) {
    const issues = checkFile(file, directTablePatterns);
    allIssues.push(...issues);
    totalIssues += issues.length;
  }
  
  if (totalIssues > 0) {
    console.error('❌ Found violations of canonical arrears usage:\n');
    
    // Group issues by file
    const issuesByFile = {};
    for (const issue of allIssues) {
      if (!issuesByFile[issue.file]) {
        issuesByFile[issue.file] = [];
      }
      issuesByFile[issue.file].push(issue);
    }
    
    for (const [file, issues] of Object.entries(issuesByFile)) {
      console.error(`📁 ${file}:`);
      for (const issue of issues) {
        console.error(`  Line ${issue.line}: ${issue.message}`);
        console.error(`  Pattern: ${issue.pattern}`);
      }
      console.error('');
    }
    
    console.error(`\n❌ Total violations: ${totalIssues}`);
    console.error('\n💡 All arrears functionality must use canonical database views:');
    console.error('   - Use getLateTenants() from @rental-app/api');
    console.error('   - Use getLatePeriodsForLease() from @rental-app/api');
    console.error('   - Use /api/arrears/late-tenants API endpoint');
    console.error('   - Use /api/arrears/leases/[leaseId]/periods API endpoint');
    
    process.exit(1);
  } else {
    console.log('✅ No canonical arrears usage violations found!');
    console.log('🎉 All arrears functionality is using canonical database views.');
  }
}

if (require.main === module) {
  main();
}

module.exports = { checkFile, getAllFiles };
