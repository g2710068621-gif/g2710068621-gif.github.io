/* 高校实验室综合管理系统 —— 权限 / 登录 / 角色切换 公共中枢
 *
 * 三角色权限矩阵：
 *   user 用户1   ：查看资料与设备、借用设备、上传资料（登录默认角色）
 *   tutor 导师   ：用户1 全部 + 审批资料 + 审批设备
 *   admin 管理员 ：院系维修人员，非实验室成员；只负责报修处理，
 *                  看不到工作台与实验室资料，不参与设备借用借出
 *
 * 接入：在所有需要登录的页面 <head> 引入 <script src="role-common.js"></script>
 *  - 未登录自动跳转 login.html
 *  - 顶栏头像下拉内注入「角色切换 + 退出登录」
 *  - [data-roles] 无权限项从 DOM 中真正移除（不出现在侧边栏）
 *  - 动态渲染元素通过 MutationObserver 持续过滤
 */
(function () {
  'use strict';

  var KEY_ROLE = 'lab-role';
  var KEY_LOGIN = 'lab-logged-in';
  var LOGIN_PAGE = 'login.html';
  var HOME_PAGE = 'lab-dashboard.html';

  var page = location.pathname.split('/').pop() || 'index.html';
  var isLoginPage = page === LOGIN_PAGE;

  // ---- 角色状态 ----
  function getRole() {
    return localStorage.getItem(KEY_ROLE) || 'user';
  }
  function setRole(role) {
    localStorage.setItem(KEY_ROLE, role);
  }
  window.ROLE = getRole();

  var ROLES = window.ROLES = [
    { key: 'user',  name: '用户1',  desc: '实验室成员' },
    { key: 'tutor', name: '导师',     desc: '实验室负责人' },
    { key: 'admin', name: '管理员',   desc: '院系维修人员 · 仅设备维修' }
  ];

  // ---- 细粒度权限函数（供各页面调用）----
  function hasRole() {
    var allow = Array.prototype.slice.call(arguments);
    return allow.indexOf(window.ROLE) > -1;
  }
  window.hasRole = hasRole;
  // 管理员（院系维修人员）：非实验室成员，只负责设备维修
  //   - 看不到工作台与任何实验室资料
  //   - 不参与设备借用借出（不能借用、不能审批借用）
  //   - 设备台账只读（维修需查设备信息），不新增/报废
  //   - 唯一可操作：报修处理（受理 / 完成工单），导师不可用
  window.canViewMaterials   = function () { return hasRole('user', 'tutor'); };
  window.canUploadMaterial  = function () { return hasRole('user', 'tutor'); };
  window.canApproveMaterial = function () { return hasRole('tutor'); };
  window.canViewDevices     = function () { return true; };
  window.canBorrowDevice    = function () { return hasRole('user', 'tutor'); };
  window.canApproveDevice   = function () { return hasRole('tutor'); };
  window.canModifyDevice    = function () { return hasRole('tutor'); };
  window.canHandleRepair    = function () { return hasRole('admin'); };
  window.isManager          = function () { return hasRole('tutor', 'admin'); };

  // ---- 登录守卫：未登录跳转登录页（登录页自身不拦截）----
  function enforceLogin() {
    if (isLoginPage) return true;
    if (localStorage.getItem(KEY_LOGIN) !== 'true') {
      location.replace(LOGIN_PAGE);
      return false;
    }
    return true;
  }
  window.enforceLogin = enforceLogin;

  // ---- 页面级拦截 ----
  //  1) 管理员：资料页 / 工作台 / 借用相关页 均不可访问
  //  2) 借用审批页：仅导师可访问（用户1 直接输入地址也会被拦截）
  function enforcePageAccess() {
    var msg = null;
    var backHref = 'lab-repair.html';
    var backText = '前往报修处理 →';

    if (window.ROLE === 'admin') {
      var blocked = {
        'lab-resources.html': '院系管理员仅负责设备维修，无法访问实验室科研资料。',
        'lab-upload.html':    '院系管理员仅负责设备维修，无法访问实验室科研资料。',
        'lab-material-approve.html': '院系管理员仅负责设备维修，无法访问实验室科研资料。',
        'lab-dashboard.html': '工作台仅对实验室成员开放，院系管理员请前往报修处理。',
        'lab-borrow.html':    '设备借用借出由实验室导师审批，院系管理员不参与借用流程。',
        'lab-borrow-approve.html': '设备借用借出由实验室导师审批，院系管理员不参与借用流程。'
      };
      msg = blocked[page] || null;
    } else if (page === 'lab-borrow-approve.html' && !window.canApproveDevice()) {
      msg = '借用审批仅限导师操作，你可以前往借用申请页提交申请。';
      backHref = 'lab-borrow.html';
      backText = '前往借用申请 →';
    } else if (page === 'lab-material-approve.html' && !window.canApproveMaterial()) {
      msg = '资料审批仅限导师操作，你可以前往资源列表查看资料。';
      backHref = 'lab-resources.html';
      backText = '前往资源列表 →';
    }

    if (!msg) return true;

    var main = document.querySelector('main');
    if (main) {
      main.innerHTML =
        '<div class="flex flex-col items-center justify-center text-center py-24">' +
        '  <div class="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">' +
        '    <svg class="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">' +
        '      <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>' +
        '    </svg>' +
        '  </div>' +
        '  <h2 class="text-lg font-semibold text-slate-700 mb-2">无访问权限</h2>' +
        '  <p class="text-sm text-slate-400 mb-6">' + msg + '</p>' +
        '  <a href="' + backHref + '" class="h-9 px-4 inline-flex items-center text-sm rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700">' + backText + '</a>' +
        '</div>';
    }
    return false;
  }

  // ---- 侧边栏：唯一定义处 ----
  // 以后增删菜单 / 改链接 / 改权限，只改下面这一份数据，7 个页面自动同步。
  var ICONS = {
    home:     '<path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1h-2z"/>',
    materials:'<path stroke-linecap="round" stroke-linejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>',
    upload:   '<path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/>',
    devices:  '<path stroke-linecap="round" stroke-linejoin="round" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"/>',
    borrow:   '<path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>',
    approve:  '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>',
    repair:   '<path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>',
    wrench:   '<path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>'
  };

  // 菜单结构：分组 -> 菜单项。roles 省略表示所有角色可见。
  var MENU = [
    { group: null, items: [
      { nav: 'home', label: '首页（工作台）', href: 'lab-dashboard.html', icon: 'home', roles: ['user', 'tutor'], big: true }
    ]},
    { group: '科研资源', roles: ['user', 'tutor'], items: [
      { nav: 'materials',       label: '资源列表', href: 'lab-resources.html',       icon: 'materials' },
      { nav: 'upload',          label: '资料上传', href: 'lab-upload.html',          icon: 'upload' },
      { nav: 'material-approve',label: '资料审批', href: 'lab-material-approve.html', icon: 'approve', roles: ['tutor'] }
    ]},
    { group: '仪器设备', items: [
      { nav: 'devices',        label: '仪器台账', href: 'lab-devices.html',        icon: 'devices' },
      { nav: 'borrow-apply',   label: '借用申请', href: 'lab-borrow.html',         icon: 'borrow',  roles: ['user', 'tutor'] },
      { nav: 'borrow-approve', label: '借用审批', href: 'lab-borrow-approve.html', icon: 'approve', roles: ['tutor'] },
      { nav: 'repair-apply',   label: '故障报修', href: 'lab-repair.html',         icon: 'repair',  roles: ['user', 'tutor'] },
      { nav: 'repair-handle',  label: '报修处理', href: 'lab-repair.html',         icon: 'wrench',  roles: ['admin'] }
    ]}
  ];

  // 当前页面对应的导航 key
  function activeNav() {
    var map = {
      'lab-dashboard.html': 'home',
      'lab-resources.html': 'materials',
      'lab-upload.html':    'upload',
      'lab-material-approve.html': 'material-approve',
      'lab-devices.html':   'devices',
      'lab-borrow.html':    'borrow-apply',
      'lab-borrow-approve.html': 'borrow-approve',
      'lab-repair.html':    window.ROLE === 'admin' ? 'repair-handle' : 'repair-apply'
    };
    return map[page] || '';
  }

  // ---- 侧边栏：统一渲染（无权限项不生成，不是 CSS 隐藏）----
  function renderSidebar() {
    var nav = document.querySelector('aside nav');
    if (!nav) return;
    var active = activeNav();
    var html = '';

    MENU.forEach(function (sec) {
      if (sec.roles && sec.roles.indexOf(window.ROLE) === -1) return;
      var items = (sec.items || []).filter(function (it) {
        return !it.roles || it.roles.indexOf(window.ROLE) > -1;
      });
      if (items.length === 0) return; // 空分组不渲染

      if (sec.group) {
        html += '<div class="pt-2"><p class="px-3 py-1.5 text-xs font-medium text-slate-400 uppercase tracking-wider">' + sec.group + '</p>';
      }
      items.forEach(function (it) {
        var isActive = it.nav === active;
        var pad = it.big ? 'px-3 py-2.5' : 'px-3 py-2';
        var cls = isActive
          ? 'flex items-center gap-2.5 ' + pad + ' rounded-lg bg-brand-50 text-brand-600 font-medium'
          : 'flex items-center gap-2.5 ' + pad + ' rounded-lg text-slate-600 hover:bg-slate-50 transition-colors';
        html +=
          '<a href="' + it.href + '" data-nav="' + it.nav + '" class="' + cls + '">' +
          '<svg class="w-4 h-4 shrink-0 ' + (isActive ? 'text-brand-600' : 'text-slate-400') + '" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">' +
          ICONS[it.icon] + '</svg>' + it.label + '</a>';
      });
      if (sec.group) html += '</div>';
    });

    if (nav.__html !== html) {
      nav.__html = html;
      nav.innerHTML = html;
    }
  }

  // ---- 正文区：无权限元素真正移除 ----
  //  侧边栏已由 renderSidebar 按角色生成，这里只处理页面其余部分：
  //  main 内部 + 弹窗等位于 main 之外的容器（侧边栏 aside 不再带 data-roles）。
  function stripUnauthorized() {
    document.querySelectorAll('[data-roles]').forEach(function (el) {
      if (el.closest('aside')) return; // 侧边栏由 renderSidebar 负责
      var allow = (el.dataset.roles || '').split(/\s+/).filter(Boolean);
      if (allow.indexOf(window.ROLE) === -1) {
        el.remove();
      }
    });
  }

  // ---- 高亮导航（侧边栏渲染时已带高亮，保留供动态内容调用）----
  function highlightNav() {
    var target = activeNav();
    document.querySelectorAll('aside nav a[data-nav]').forEach(function (a) {
      var on = a.getAttribute('data-nav') === target;
      a.classList.toggle('bg-brand-50', on);
      a.classList.toggle('text-brand-600', on);
      a.classList.toggle('font-medium', on);
      a.classList.toggle('text-slate-600', !on);
    });
  }

  // ---- 头像下拉：注入角色切换 + 退出登录 ----
  function currentRoleName() {
    // 右上角显示当前角色名
    return window.ROLES.find(function (x) { return x.key === window.ROLE; }).name;
  }
  // 头像圆形文字：角色首字（普通用户→用、导师→导、管理员→管）
  function avatarChar() {
    var map = { user: '用', tutor: '导', admin: '管' };
    return map[window.ROLE] || '用';
  }

  // 各角色切换后的默认页：管理员进仪器台账，成员进工作台
  var ROLE_LANDING = { user: 'lab-dashboard.html', tutor: 'lab-dashboard.html', admin: 'lab-devices.html' };

  // 判断某角色能否停留在当前页（与页面拦截规则保持一致）
  function pageAllowedFor(role) {
    if (role === 'admin') {
      // 管理员仅可访问仪器台账与报修处理
      return ['lab-devices.html', 'lab-repair.html'].indexOf(page) > -1;
    }
    // 借用审批页、资料审批页仅导师可停留
    if ((page === 'lab-borrow-approve.html' || page === 'lab-material-approve.html') && role !== 'tutor') return false;
    return true;
  }

  function ensureUserMenu() {
    var header = document.querySelector('header');
    if (!header) return;

    // 移除旧的整排角色切换器
    var oldSwitch = document.getElementById('role-switch');
    if (oldSwitch) {
      var box = oldSwitch.parentElement;
      // lab-upload 里 role-switch 直接就在 header 下
      if (box === header) oldSwitch.remove();
      else if (box) box.remove();
    }

    var menu = document.getElementById('user-menu');
    if (!menu) {
      menu = document.createElement('div');
      menu.id = 'user-menu';
      menu.className = 'relative';
      menu.innerHTML =
        '<button type="button" id="user-menu-btn" class="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-800 rounded-lg px-2 py-1.5 hover:bg-slate-50 transition-colors" aria-expanded="false" aria-haspopup="true">' +
        '  <span class="w-7 h-7 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center text-xs font-medium">' + avatarChar() + '</span>' +
        '  <span id="current-user" class="font-medium">' + currentRoleName() + '</span>' +
        '  <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>' +
        '</button>' +
        '<div id="user-menu-panel" class="hidden absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-lg border border-slate-100 py-1.5 z-30" role="menu"></div>';
      header.appendChild(menu);
    }

    // 无论菜单是页面自带的还是脚本新建的，头像区都同步为当前角色
    var cur = document.getElementById('current-user');
    if (cur) cur.textContent = currentRoleName();
    var avatar = document.querySelector('#user-menu-btn span.rounded-full');
    if (avatar) avatar.textContent = avatarChar();

    var panel = document.getElementById('user-menu-panel');
    if (panel) {
      var roleItems = ROLES.map(function (r) {
        var active = r.key === window.ROLE;
        return '<button type="button" data-switch-role="' + r.key + '" class="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-sm rounded-md transition-colors ' +
          (active ? 'bg-brand-50 text-brand-600 font-semibold' : 'text-slate-600 hover:bg-slate-50') + '">' +
          '<span class="flex items-center gap-2">' +
          '<span class="w-1.5 h-1.5 rounded-full ' + (active ? 'bg-brand-600' : 'bg-slate-300') + '"></span>' +
          r.name + '</span>' +
          (active ? '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' : '') +
          '</button>';
      }).join('');

      panel.innerHTML =
        '<div class="px-3.5 py-2 text-xs text-slate-400 border-b border-slate-100">当前身份：<span class="font-medium text-brand-600">' + currentRoleName() + '</span></div>' +
        '<div class="px-3.5 py-1.5 text-xs text-slate-400">切换角色</div>' +
        '<div class="px-1.5 space-y-0.5">' + roleItems + '</div>' +
        '<div class="my-1 border-t border-slate-100"></div>' +
        '<button type="button" id="logout-btn" class="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors">' +
        '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>' +
        '退出登录</button>';

      panel.querySelectorAll('[data-switch-role]').forEach(function (b) {
        b.onclick = function () {
          var next = b.getAttribute('data-switch-role');
          setRole(next);
          // 若新角色无权停留在当前页，跳到该角色的默认页（管理员→仪器台账）
          location.href = pageAllowedFor(next) ? page : (ROLE_LANDING[next] || HOME_PAGE);
        };
      });
      var logout = document.getElementById('logout-btn');
      if (logout) {
        logout.onclick = function () {
          localStorage.removeItem(KEY_LOGIN);
          localStorage.removeItem(KEY_ROLE);
          location.replace(LOGIN_PAGE);
        };
      }
    }

    var btn = document.getElementById('user-menu-btn');
    if (btn && !btn.__bound) {
      btn.__bound = true;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = panel.classList.toggle('hidden') === false;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    if (!document.__menuDocBound) {
      document.__menuDocBound = true;
      document.addEventListener('click', function (e) {
        if (menu && !menu.contains(e.target)) {
          panel.classList.add('hidden');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        }
      });
    }
  }

  // ---- 初始化 ----
  function init() {
    if (!enforceLogin()) return;
    renderSidebar();
    ensureUserMenu();
    enforcePageAccess();
    stripUnauthorized();

    if (window.MutationObserver) {
      var busy = false, timer = null;
      var mo = new MutationObserver(function () {
        if (busy) return;
        clearTimeout(timer);
        timer = setTimeout(function () {
          busy = true;
          mo.disconnect();
          try {
            stripUnauthorized();
          } finally {
            setTimeout(function () {
              mo.observe(document.body, { childList: true, subtree: true });
              busy = false;
            }, 0);
          }
        }, 60);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  // 登录页使用的公开 API
  window.LabAuth = {
    login: function (role) {
      localStorage.setItem(KEY_LOGIN, 'true');
      // 登录默认进入「用户1」，除非显式指定角色
      localStorage.setItem(KEY_ROLE, role || 'user');
    },
    isLoggedIn: function () { return localStorage.getItem(KEY_LOGIN) === 'true'; },
    goHome: function () { location.replace(HOME_PAGE); }
  };

  if (isLoginPage) return; // 登录页只挂 LabAuth，不执行守卫与菜单注入

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
