/* 高校实验室综合管理系统 —— 权限 / 登录 / 角色切换 公共中枢
 *
 * 三角色权限矩阵：
 *   user 用户1   ：查看资料与设备、借用设备、上传资料（登录默认角色）
 *   tutor 导师   ：用户1 全部 + 审批资料 + 审批设备
 *   admin 管理员  ：仅设备台账修改 + 设备审批（院系级，不接触任何实验室资料）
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
    { key: 'admin', name: '管理员',   desc: '院系管理员 · 仅设备管理' }
  ];

  // ---- 细粒度权限函数（供各页面调用）----
  function hasRole() {
    var allow = Array.prototype.slice.call(arguments);
    return allow.indexOf(window.ROLE) > -1;
  }
  window.hasRole = hasRole;
  window.canViewMaterials   = function () { return hasRole('user', 'tutor'); };
  window.canUploadMaterial  = function () { return hasRole('user', 'tutor'); };
  window.canApproveMaterial = function () { return hasRole('tutor'); };
  window.canViewDevices     = function () { return true; };
  window.canBorrowDevice    = function () { return hasRole('user', 'tutor'); };
  window.canApproveDevice   = function () { return hasRole('tutor', 'admin'); };
  window.canModifyDevice    = function () { return hasRole('admin'); };
  window.isManager          = function () { return canApproveDevice(); };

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

  // ---- 管理员资料页拦截 ----
  function enforcePageAccess() {
    if (window.ROLE === 'admin' && (page === 'lab-resources.html' || page === 'lab-upload.html')) {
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
          '  <p class="text-sm text-slate-400 mb-6">院系管理员仅负责设备管理，无法访问实验室科研资料。</p>' +
          '  <a href="lab-devices.html" class="h-9 px-4 inline-flex items-center text-sm rounded-lg bg-brand-600 text-white font-medium hover:bg-brand-700">前往设备台账 →</a>' +
          '</div>';
      }
      return false;
    }
    return true;
  }

  // ---- 侧边栏：无权限项真正移除；空分组一并移除 ----
  function stripUnauthorized() {
    document.querySelectorAll('[data-roles]').forEach(function (el) {
      var allow = (el.dataset.roles || '').split(/\s+/).filter(Boolean);
      if (allow.indexOf(window.ROLE) === -1) {
        el.remove();
      }
    });
    // 移除只剩下分组标题、没有任何链接的空分组
    document.querySelectorAll('aside nav > div').forEach(function (grp) {
      if (!grp.querySelector('a')) grp.remove();
    });
  }

  // ---- 高亮导航 ----
  function highlightNav() {
    var map = {
      'lab-dashboard.html': 'home',
      'lab-resources.html': 'materials',
      'lab-upload.html': 'upload',
      'lab-devices.html': 'devices',
      'lab-borrow.html': window.ROLE === 'admin' ? 'borrow-approve' : 'borrow-apply',
      'lab-repair.html': window.ROLE === 'admin' ? 'repair-handle' : 'repair-apply'
    };
    var target = map[page];
    document.querySelectorAll('aside nav a[data-nav]').forEach(function (a) {
      a.classList.remove('bg-brand-50', 'text-brand-600', 'font-medium');
      a.classList.add('text-slate-600');
      if (a.getAttribute('data-nav') === target) {
        a.classList.remove('text-slate-600');
        a.classList.add('bg-brand-50', 'text-brand-600', 'font-medium');
      }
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
          setRole(b.getAttribute('data-switch-role'));
          location.reload();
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
    ensureUserMenu();
    enforcePageAccess();
    stripUnauthorized();
    highlightNav();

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
            highlightNav();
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
