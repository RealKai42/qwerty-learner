import { articleWordsPlugin } from './scripts/articleWords'
import { readNewDictionaries } from './scripts/changelogPage'
import { chapterTextsPlugin } from './scripts/chapterTexts'
import { examplesPlugin, notesPlugin, sensesPlugin } from './scripts/examples'
import { introductionPlugin } from './scripts/introduction'
import { meaningsPlugin } from './scripts/meanings'
import { searchPagesPlugin } from './scripts/searchPages'
import { studyWordsPlugin } from './scripts/studyWords'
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

/** The tests open the site thousands of times, and packing the same files each time took over a quarter of the processor. */
const plainPreviewPlugin = (): PluginOption => ({
  name: 'plain-preview',
  configurePreviewServer({ middlewares }) {
    middlewares.use((request, _response, next) => {
      delete request.headers['accept-encoding']
      next()
    })
  },
})

// https://vitejs.dev/config/
export default defineConfig(async ({ mode }) => {
  const latestCommitHash = await new Promise<string>((resolve) => {
    return getLastCommit((err, commit) => resolve(err || !commit?.shortHash ? 'unknown' : commit.shortHash))
  })
  return {
    plugins: [
      react({ babel: { plugins: [jotaiDebugLabel, jotaiReactRefresh] } }),
      visualizer() as PluginOption,
      examplesPlugin() as PluginOption,
      notesPlugin() as PluginOption,
      sensesPlugin() as PluginOption,
      meaningsPlugin() as PluginOption,
      wordLibraryPlugin() as PluginOption,
      studyWordsPlugin() as PluginOption,
      articleWordsPlugin() as PluginOption,
      chapterTextsPlugin() as PluginOption,
      introductionPlugin() as PluginOption,
      searchPagesPlugin() as PluginOption,
      plainPreviewPlugin(),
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
      REACT_APP_DEPLOY_ENV: JSON.stringify(process.env.REACT_APP_DEPLOY_ENV),
      NEW_DICTIONARIES: JSON.stringify(readNewDictionaries()),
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
