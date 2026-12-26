/* oxlint-disable no-console */
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import ts from 'typescript'
import { getPackageBuildOrder, readPackages } from './read-packages'

export interface DeclarationPackage {
  name: string
  path: string
  private?: boolean
}

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)

function getPackages(): DeclarationPackage[] {
  return getPackageBuildOrder(readPackages(join(repositoryRoot, 'packages')))
}

/**
 * Packages whose dependencies expose different declarations to `import` and `require`.
 * They need a separate ESM declaration tree, all other packages share a single tree
 * between both formats, which keeps module augmentation shared as well.
 */
const PACKAGES_WITH_ESM_DECLARATIONS = new Set(['@mantine-vue/tiptap'])

function getModuleSpecifier(node: ts.Node) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
    return node.moduleSpecifier
  }

  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    return node.argument.literal
  }

  if (ts.isModuleDeclaration(node)) {
    return node.name
  }

  return undefined
}

function getEsmSpecifier(
  directory: string,
  specifier: string,
  files: Set<string>,
  extension: string,
) {
  const target = posix.join(directory, specifier)

  if (files.has(`${target}.d.ts`)) {
    return `${specifier}${extension}`
  }

  if (files.has(posix.join(target, 'index.d.ts'))) {
    return `${specifier.replace(/\/$/, '')}/index${extension}`
  }

  return undefined
}

/** Relative specifiers must include a file extension in ESM declarations (`NodeNext`). */
export function getEsmDeclaration(
  file: string,
  source: string,
  files: Set<string>,
  extension: '.js' | '.mjs',
) {
  const directory = posix.dirname(file)
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest)
  let result = ''
  let offset = 0

  function visit(node: ts.Node) {
    const specifier = getModuleSpecifier(node)
    if (specifier && ts.isStringLiteral(specifier) && specifier.text.startsWith('.')) {
      const replacement = getEsmSpecifier(directory, specifier.text, files, extension)
      if (replacement) {
        result += source.slice(offset, specifier.getStart(sourceFile) + 1) + replacement
        offset = specifier.end - 1
      }
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return result + source.slice(offset)
}

function writeEsmDeclarations(packageName: string, declarationDir: string) {
  const files = new Set(
    readdirSync(declarationDir, { recursive: true, encoding: 'utf8' })
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => file.endsWith('.d.ts')),
  )
  const hasEsmTree = PACKAGES_WITH_ESM_DECLARATIONS.has(packageName)

  for (const file of hasEsmTree ? files : ['index.d.ts']) {
    const source = readFileSync(join(declarationDir, file), 'utf8')
    writeFileSync(
      join(declarationDir, file.replace(/\.d\.ts$/, '.d.mts')),
      getEsmDeclaration(file, source, files, hasEsmTree ? '.mjs' : '.js'),
    )
  }
}

export function generateDeclarations(packages: DeclarationPackage[] = getPackages()) {
  const outputRoot = mkdtempSync(join(tmpdir(), 'mantine-vue-types-'))
  const vueTsc = require.resolve('vue-tsc/bin/vue-tsc.js')

  try {
    const result = spawnSync(
      process.execPath,
      [
        vueTsc,
        '--project',
        'tsconfig.json',
        '--emitDeclarationOnly',
        '--declarationMap',
        'false',
        '--outDir',
        outputRoot,
      ],
      { cwd: repositoryRoot, encoding: 'utf8', stdio: 'pipe' },
    )

    if (result.status !== 0) {
      process.stderr.write(result.stdout)
      process.stderr.write(result.stderr)
      throw new Error('Declaration generation failed')
    }

    for (const pkg of packages.filter((item) => !item.private)) {
      const packageFolder = pkg.name.replace('@mantine-vue/', '')
      const emittedSource = join(outputRoot, 'packages', '@mantine-vue', packageFolder, 'src')
      const declarationDir = join(pkg.path, 'lib')

      if (!existsSync(join(emittedSource, 'index.d.ts'))) {
        throw new Error(`No declarations were emitted for ${pkg.name}`)
      }

      rmSync(declarationDir, { recursive: true, force: true })
      cpSync(emittedSource, declarationDir, { recursive: true })

      writeEsmDeclarations(pkg.name, declarationDir)

      console.log(`Generated declarations for ${pkg.name}`)
    }
  } finally {
    rmSync(outputRoot, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  generateDeclarations()
}
