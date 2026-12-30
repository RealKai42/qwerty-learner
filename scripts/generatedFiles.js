const { createHash } = require('crypto')
const fs = require('fs')
const path = require('path')

/**
 * Vite plugin that serves JSON files which a build makes, as /<name>/<id>.<version>.json. `define` gets the version, and
 * returns the constants for the app.
 *
 * With `isKept`, the address is /<name>/<id>.json?<version>. A page that was open before a new version still finds the file
 * then, for data that it asks for late.
 */
const generatedFilesPlugin = (name, files, define, { isKept = false } = {}) => {
  // Browsers keep a file for good, so its address changes whenever its content does.
  const hash = createHash('sha256')
  files.forEach((json, id) => hash.update(id).update(json))
  const version = hash.digest('hex').slice(0, 10)

  const suffix = isKept ? '.json' : `.${version}.json`

  let outDir
  return {
    name,
    config: () => ({ define: define(version) }),
    configResolved: (config) => {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer: (server) => {
      server.middlewares.use(`/${name}`, (request, response, next) => {
        const id = decodeURIComponent(request.url.slice(1).split('?')[0]).replace(suffix, '')
        if (!files.has(id)) return next()
        response.setHeader('Content-Type', 'application/json')
        response.end(files.get(id))
      })
    },
    // Written here instead of handed to Rollup, which would compress and list each of them.
    writeBundle: () => {
      const directory = path.join(outDir, name)
      fs.mkdirSync(directory, { recursive: true })
      files.forEach((json, id) => fs.writeFileSync(path.join(directory, `${id}${suffix}`), json))
    },
  }
}

module.exports = { generatedFilesPlugin }
