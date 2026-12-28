import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const run = (...args) => execFileSync('git', args, { stdio: 'inherit' })
async function publish() {
  if (git('branch', '--show-current') !== 'main' || git('status', '--porcelain'))
    throw Error('Commit changes on main before publishing.')
  if (!existsSync('dist/index.html')) throw Error('Run npm run check first.')
  const owner = process.argv[2] || 'Volkula'
  if (!/^[a-zA-Z0-9-]+$/.test(owner)) throw Error('Invalid GitHub login')
  const repo = owner + '/plyform',
    url = 'https://github.com/' + repo + '.git'
  const hasOrigin = git('remote').split('\n').includes('origin')
  if (hasOrigin && git('remote', 'get-url', 'origin') !== url)
    throw Error('Unexpected origin. No changes made.')
  // Use the existing credential helper. Never log or write its response to disk.
  const auth = execFileSync('git', ['credential', 'fill'], {
    input: 'protocol=https\nhost=github.com\nusername=' + owner + '\n\n',
    encoding: 'utf8',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
  })
  const token = auth.match(/^password=(.+)$/m)?.[1]
  if (!token) throw Error('GitHub login required')
  const api = async (path, method = 'GET', body) => {
    const res = await fetch('https://api.github.com/' + path, {
      method,
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'plyform-publish',
      },
      body: body && JSON.stringify(body),
    })
    if (res.status === 404 && method === 'GET') return null
    if (res.status === 204) return {}
    const json = await res.json()
    if (!res.ok) throw Error(method + ' ' + path + ' · HTTP ' + res.status + ' · ' + json.message)
    return json
  }
  if ((await api('user')).login !== owner) throw Error('Wrong GitHub account')
  const path = 'repos/' + repo
  let remote = await api(path)
  if (!remote) {
    remote = await api('user/repos', 'POST', {
      name: 'plyform',
      private: false,
      auto_init: false,
      description: 'Open-source 3D editor for laser-cut plywood · SVG, DXF, STL',
    })
  } else if (remote.private || !remote.permissions.push || (!hasOrigin && remote.size !== 0)) {
    throw Error('Repository already exists or is not writable. Refusing to overwrite.')
  }
  if (!hasOrigin) run('remote', 'add', 'origin', url)
  const pages = await api(path + '/pages')
  if (!pages) await api(path + '/pages', 'POST', { build_type: 'workflow' })
  else if (pages.build_type !== 'workflow') await api(path + '/pages', 'PUT', { build_type: 'workflow' })
  run('push', '-u', 'origin', 'main')
  run('config', '--local', 'core.hooksPath', '.githooks')
  const site = await api(path + '/pages')
  console.log(remote.html_url, site?.html_url, 'Deployment queued. Check GitHub Actions.')
}
publish().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
