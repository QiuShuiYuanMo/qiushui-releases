(() => {
  'use strict';

  const releases = 'https://github.com/QiuShuiYuanMo/qiushui-releases/releases';
  const platforms = {
    windows: { name: 'Windows', description: 'Windows 10 / 11 · x64', hint: '适用于 64 位 Windows 电脑。' },
    android: { name: 'Android', description: 'Android 7.0 及以上', hint: '不确定手机架构时，选择通用 APK。' },
    linux: { name: 'Linux', description: 'x86_64 / ARM64 · AppImage / DEB', hint: 'Ubuntu 和 Debian 可选择 DEB，其他发行版可试用 AppImage；ARM64 设备请选择 arm64 安装包。' },
    macos: { name: 'macOS', description: 'Apple Silicon / Intel', hint: '在苹果菜单的「关于本机」中查看芯片。M 系列请选择 Apple Silicon，Intel 芯片请选择 Intel。' }
  };
  const signatures = { release: '正式签名', unsigned: '未签名', 'self-signed': '自签名', signed: '已签名' };
  const $ = id => document.getElementById(id);
  const dialog = $('packages');

  function element(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  function icon(name, cls = 'icon') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.setAttribute('class', cls);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }

  function size(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  }

  function detectPlatform() {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return 'android';
    if (/iPad|iPhone|iPod|CrOS/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return null;
    if (/Windows/i.test(ua) && !/Windows Phone|Win32; x86/i.test(ua)) return 'windows';
    if (/Macintosh|Mac OS X/i.test(ua)) return 'macos';
    if (/Linux/i.test(ua) && !/arm|aarch64|i[3-6]86/i.test(ua)) return 'linux';
    return null;
  }

  // Only link to named files in the public release repository. Older platforms
  // keep their own tag and must not inherit the latest version label.
  function readManifest(data) {
    const latest = `v${data.version}`;
    if (!/^v\d+\.\d+\.\d+$/.test(latest) || data.releaseUrl !== `${releases}/tag/${latest}` ||
        !/^\d{4}-\d{2}-\d{2}$/.test(data.releasedAt) || !Array.isArray(data.assets)) throw Error('Invalid release');
    const assets = data.assets.map(asset => {
      const tag = /\/download\/(v\d+\.\d+\.\d+)\//.exec(asset.url)?.[1];
      if (!tag || !/^[\w-][\w.-]*$/.test(asset.name) || asset.url !== `${releases}/download/${tag}/${asset.name}` ||
          !Number.isSafeInteger(asset.size) || asset.size <= 0 || !/^[\da-f]{64}$/i.test(asset.sha256)) throw Error('Invalid package');
      return { ...asset, tag };
    });
    const sums = assets.find(a => a.kind === 'checksums' && a.tag === latest);
    if (!sums || !assets.some(a => a.platform in platforms)) throw Error('Missing files');
    return { ...data, latest, assets, sums };
  }

  function downloadLink(asset, label, style) {
    const a = element('a', `button ${style}`);
    a.setAttribute('aria-label', `下载 ${asset.label || asset.name}，${size(asset.size)}`);
    a.href = asset.url;
    a.download = asset.name;
    a.append(icon('download'), label);
    return a;
  }

  function showChoices(platform, assets) {
    const meta = platforms[platform];
    $('dialog-title').textContent = `下载 ${meta.name} 版`;
    $('dialog-hint').textContent = meta.hint;
    const choices = assets.map(asset => {
      const row = element('div', 'package');
      const title = element('div');
      const info = [asset.tag, size(asset.size), signatures[asset.signed]].filter(Boolean);
      const label = asset.kind === 'aab' ? 'AAB · 仅供应用商店' : asset.label || asset.name;
      title.append(element('h3', '', label), element('p', '', info.join(' · ')));
      row.append(title, downloadLink(asset, '下载', 'outline'));
      return row;
    });
    $('package-list').replaceChildren(...choices);
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function setupDownloads(data) {
    const detected = detectPlatform();
    const grid = $('platform-grid');
    const primary = $('primary-download');
    const details = $('package-meta');
    $('version').textContent = `${data.latest} 正式版`;
    $('date').textContent = `${data.releasedAt.replaceAll('-', '.')} 发布`;
    $('release-meta').hidden = false;
    $('release-link').href = data.releaseUrl;
    $('sums-link').href = data.sums.url;
    $('sums-link').download = data.sums.name;
    $('sums-link').title = `${data.latest} · ${data.sums.name}`;

    for (const [key, meta] of Object.entries(platforms)) {
      const assets = data.assets.filter(a => a.platform === key || (key === 'windows' && a.kind === 'cert'));
      if (!assets.length) continue;
      const current = detected === key;
      const latest = assets.some(a => a.tag === data.latest);
      const first = assets[0];
      const card = element('article', `platform${current ? ' current' : ''}`);
      card.dataset.platform = key;
      const head = element('div', 'platform-head');
      head.append(icon(key, 'platform-icon'));
      if (!latest) head.append(element('span', 'marker old', `${first.tag} 旧版`));
      else if (current) head.append(element('span', 'marker', '当前设备'));
      const description = element('p', '', meta.description);
      const style = current ? 'primary' : 'outline';
      let action;
      if (assets.length === 1) {
        action = downloadLink(first, `下载 ${first.name.split('.').pop().toUpperCase()}`, style);
        if (first.signed) description.append(` · ${signatures[first.signed] || first.signed}`);
      } else {
        action = element('button', `button ${style}`);
        action.type = 'button';
        action.setAttribute('aria-label', `选择 ${meta.name} 安装包`);
        action.setAttribute('aria-haspopup', 'dialog');
        action.append('选择版本', icon('down'));
        action.addEventListener('click', () => showChoices(key, assets));
      }
      card.append(head, element('h3', '', meta.name), description, action);
      grid.append(card);
      if (!current) continue;

      const target = assets.find(a => a.tag === data.latest && (
        (key === 'windows' && a.kind === 'installer' && a.arch === 'x64') ||
        (key === 'android' && a.kind === 'apk' && a.arch === 'universal') ||
        (key === 'linux' && a.kind === 'appimage' && a.arch === 'x64')
      ));
      if (target) {
        primary.querySelector('span').textContent = `下载 ${meta.name} 版`;
        primary.href = target.url;
        primary.download = target.name;
        const format = { windows: 'x64 · EXE', android: '通用 APK', linux: 'x64 · AppImage' }[key];
        const tags = [format, size(target.size), signatures[target.signed]].filter(Boolean);
        details.append(...tags.map(text => element('span', '', text)));
        const link = element('a', '', '文件校验');
        link.href = '#verify';
        details.append(link);
      } else if (assets.length > 1) {
        // Do not assume Apple Silicon: Safari can report Intel on both chip families.
        const button = element('button', 'button primary');
        button.id = primary.id;
        button.type = 'button';
        button.setAttribute('aria-haspopup', 'dialog');
        button.append(icon('download'), `选择 ${meta.name} 版本`);
        button.addEventListener('click', () => showChoices(key, assets));
        primary.replaceWith(button);
        details.textContent = `${meta.name} ${latest ? data.latest : `提供历史版 ${first.tag}`} · ${meta.description}`;
      }
    }
    if (!details.textContent) details.textContent = 'Windows · Android · Linux · macOS';
    $('loading').hidden = true;
  }

  let toastTimer;
  function toast(text) {
    clearTimeout(toastTimer);
    $('toast').textContent = text;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2500);
  }

  async function copyHash(code) {
    try {
      await navigator.clipboard.writeText(code.textContent);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      try {
        if (!document.execCommand('copy')) throw Error('Copy unavailable');
        selection.removeAllRanges();
      } catch {
        toast('校验值已选中，请手动复制');
        return;
      }
    }
    toast('已复制 SHA256 校验值');
  }

  function setupVerification(assets) {
    for (const asset of assets) {
      const row = element('div', 'hash');
      const title = element('h3', '', asset.name);
      title.append(element('small', '', size(asset.size)));
      const code = element('code', '', asset.sha256);
      const copy = element('button', 'text-link');
      copy.type = 'button';
      copy.setAttribute('aria-label', `复制 ${asset.name} 的 SHA256`);
      copy.append(icon('copy'), '复制');
      copy.addEventListener('click', () => copyHash(code));
      row.append(title, code, copy);
      $('hash-list').append(row);
    }

    const status = $('file-status');
    const input = $('file-picker');
    const drop = $('file-drop');
    const button = $('pick-file');
    function report(state, text) {
      status.dataset.state = state;
      status.textContent = text;
      status.hidden = false;
    }
    if (!window.crypto?.subtle || !File.prototype.arrayBuffer) {
      drop.hidden = true;
      report('info', '当前浏览器不支持本机校验，请展开下方校验值手动核对。');
      return;
    }
    async function verify(file) {
      if (!file || button.disabled) return;
      // Bound memory and avoid reading anything that cannot be a match.
      const candidates = assets.filter(a => a.size === file.size);
      if (!candidates.length) return report('bad', '文件大小与清单不符，请确认版本和下载是否完整。');
      button.disabled = true;
      report('info', `正在校验 ${file.name}…`);
      try {
        const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
        const digest = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
        const match = candidates.find(a => a.sha256.toLowerCase() === digest);
        if (match) report('good', `校验通过，与 ${match.name} 的 SHA256 一致。`);
        else report('bad', '校验失败，SHA256 与清单不符。请勿安装，请从官方渠道重新下载。');
      } catch {
        report('bad', '无法读取文件，请重新选择，或展开校验值手动比对。');
      } finally {
        button.disabled = false;
      }
    }
    button.disabled = false;
    button.addEventListener('click', () => input.click());
    input.addEventListener('change', () => { verify(input.files[0]); input.value = ''; });
    drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', event => {
      if (!drop.contains(event.relatedTarget)) drop.classList.remove('drag');
    });
    drop.addEventListener('drop', event => {
      event.preventDefault();
      drop.classList.remove('drag');
      if (event.dataTransfer.files.length !== 1) return report('info', '请一次选择一个文件。');
      verify(event.dataTransfer.files[0]);
    });
  }

  function setupNavigation() {
    const root = document.documentElement;
    const theme = $('theme-toggle');
    function syncTheme() {
      const dark = root.dataset.theme === 'dark';
      theme.setAttribute('aria-pressed', String(dark));
      theme.title = dark ? '切换浅色模式' : '切换深色模式';
      theme.setAttribute('aria-label', theme.title);
      document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--surface').trim();
    }
    theme.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('qsb-theme', root.dataset.theme); } catch {}
      syncTheme();
    });
    syncTheme();
    const menu = $('menu-toggle');
    const nav = $('nav');
    function menuOpen(open) {
      nav.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? '收起导航' : '展开导航');
      menu.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
    }
    menu.addEventListener('click', () => {
      const open = !nav.classList.contains('open');
      menuOpen(open);
      if (open) nav.querySelector('a').focus();
    });
    document.addEventListener('click', event => { if (!menu.contains(event.target)) menuOpen(false); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('open')) { menuOpen(false); menu.focus(); }
    });
    const links = Array.from(nav.querySelectorAll('a'));
    function trackSection() {
      const top = document.querySelector('.header').offsetHeight + 48;
      const bottom = scrollY > 0 && scrollY + innerHeight >= root.scrollHeight - 2;
      let current = links[0];
      for (const link of links) {
        if ($(link.hash.slice(1)).getBoundingClientRect().top <= top) current = link;
      }
      // A short final section may share a scroll position with the previous one.
      if (bottom) {
        current = links.find(link => link.hash === location.hash && $(link.hash.slice(1)).getBoundingClientRect().top >= top - 50)
          || links[links.length - 1];
      }
      for (const link of links) {
        if (link === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    window.addEventListener('scroll', trackSection, { passive: true });
    window.addEventListener('resize', trackSection);
    window.addEventListener('hashchange', trackSection);
    trackSection();
    $('close-dialog').addEventListener('click', () => dialog.close());
    $('dialog-verify').addEventListener('click', () => { dialog.close(); $('hashes').open = true; });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }

  async function load() {
    try {
      const response = await fetch('releases.json', { cache: 'no-cache' });
      if (!response.ok) throw Error('Manifest unavailable');
      const data = readManifest(await response.json());
      setupDownloads(data);
      setupVerification(data.assets);
    } catch {
      const link = element('a', 'text-link', '前往 GitHub 下载 →');
      link.href = releases + '/latest';
      $('loading').replaceChildren('下载清单暂时无法加载。', link);
      $('loading').hidden = false;
      document.querySelector('.verification').hidden = true;
      $('sums-link').textContent = '在 GitHub 查看校验清单 ↗';
    } finally {
      $('platform-grid').setAttribute('aria-busy', 'false');
    }
  }

  setupNavigation();
  load();
})();
