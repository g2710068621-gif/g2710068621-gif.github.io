var ROLE = localStorage.getItem('lab-role') || 'user'; // 默认普通用户

var ROLES = [
  { key: 'user', name: '普通用户' },
  { key: 'tutor', name: '导师' },
  { key: 'admin', name: '管理员' }
];

// 右上角渲染角色切换按钮
function renderSwitch() {
  var box = document.getElementById('role-switch');
  if (!box) return;
  box.innerHTML = '';
  ROLES.forEach(function (r) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = r.name;
    b.dataset.switch = r.key;
    b.className = 'role-switch text-sm px-2 py-1 rounded ' +
      (r.key === ROLE ? 'font-semibold text-brand-600' : 'text-slate-500 hover:text-slate-800');
    b.onclick = function () {
      localStorage.setItem('lab-role', r.key);
      location.reload();
    };
    box.appendChild(b);
  });
}

// 按角色隐藏无权限的菜单和按钮
function applyRole() {
  document.querySelectorAll('[data-roles]').forEach(function (el) {
    var allow = (el.dataset.roles || '').split(/\s+/);
    el.style.display = allow.indexOf(ROLE) > -1 ? '' : 'none';
  });
}

document.addEventListener('DOMContentLoaded', function () {
  renderSwitch();
  applyRole();
});
