import { articleWordsPlugin } from './scripts/articleWords'
import { examplesPlugin, notesPlugin } from './scripts/examples'
import { meaningsPlugin } from './scripts/meanings'
import { wordLibraryPlugin } from './scripts/wordLibrary'
import react from '@vitejs/plugin-react'
import { promises as fs } from 'fs'
import { getLastCommit } from 'git-last-commit'
import jotaiDebugLabel from 'jotai/babel/plugin-debug-label'
import jotaiReactRefresh from 'jotai/babel/plugin-react-refresh'
import path from 'node:path'
import { visualizer } from 'rollup-plugin-visualizer'
import Icons from 'unplugin-icons/vite'
import { defineConfig } from 'vite'
import type { PluginOption } from 'vite'

/** The stars on 2026-12-24. The introduction shows them when a build cannot ask GitHub. */
const KNOWN_STARS = 24301

/** Asked once for each build, so that visitors do not depend on GitHub, which is slow in China and limits the requests of an address. */
async function getStars(): Promise<number> {
  try {
    const response = await fetch('https://api.github.com/repos/RealKai42/qwerty-learner', { signal: AbortSignal.timeout(5000) })
    const { stargazers_count: stars } = await response.json()
    return Number.isInteger(stars) && stars > 0 ? stars : KNOWN_STARS
  } catch {
    return KNOWN_STARS
  }
}

// https://vitejs.dev/config/
export default defineConfig(async ({ command, mode }) => {
  const latestCommitHash = await new Promise<string>((resolve) => {
    return getLastCommit((err, commit) => (err ? 'unknown' : resolve(commit.shortHash)))
  })
  const stars = command === 'build' ? await getStars() : KNOWN_STARS
  return {
    plugins: [
      react({ babel: { plugins: [jotaiDebugLabel, jotaiReactRefresh] } }),
      visualizer() as PluginOption,
      examplesPlugin() as PluginOption,
      notesPlugin() as PluginOption,
      meaningsPlugin() as PluginOption,
      wordLibraryPlugin() as PluginOption,
      articleWordsPlugin() as PluginOption,
      Icons({
        compiler: 'jsx',
        jsx: 'react',
        customCollections: {
          'my-icons': {
            xiaohongshu: () => fs.readFile('./src/assets/xiaohongshu.svg', 'utf-8'),
            'donation-house': () => fs.readFile('./src/assets/donation-house.svg', 'utf-8'),
            'xiaohongshu-outline': () => fs.readFile('./src/assets/xiaohongshu-outline.svg', 'utf-8'),
          },
        },
      }),
    ],
    // The worker that saves the backup loads its libraries when it needs them.
    worker: { format: 'es' },
    build: {
      minify: true,
      outDir: 'build',
      sourcemap: false,
    },
    esbuild: {
      drop: mode === 'development' ? [] : ['console', 'debugger'],
    },
    define: {
      GITHUB_STARS: JSON.stringify(stars.toLocaleString('en-US')),
      REACT_APP_DEPLOY_ENV: JSON.stringify(process.env.REACT_APP_DEPLOY_ENV),
      LATEST_COMMIT_HASH: JSON.stringify(latestCommitHash + (process.env.NODE_ENV === 'production' ? '' : ' (dev)')),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    css: {
      modules: {
        localsConvention: 'camelCaseOnly',
      },
    },
  }
})
