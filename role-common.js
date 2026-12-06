// role‑common.js
/**
 * 角色枚举：student学生 / teacher导师 / deptAdmin院系管理员
 */
const USER_ROLE = {
  STUDENT: "student",
  TEACHER: "teacher",
  DEPT_ADMIN: "deptAdmin"
};

// 当前登录用户，模拟登录返回，实际项目由后端登录接口返回
const currentUser = {
  name: "谢静茹",
  role: USER_ROLE.STUDENT
};

// 页面‑角色权限映射：哪些角色可以访问该页面
const pagePermission = {
  "lab‑upload.html": [USER_ROLE.STUDENT, USER_ROLE.TEACHER],
  "lab‑materials‑list.html": [USER_ROLE.STUDENT, USER_ROLE.TEACHER],
  "lab‑dashboard.html": [USER_ROLE.STUDENT, USER_ROLE.TEACHER, USER_ROLE.DEPT_ADMIN],
  "equipment‑list.html": [USER_ROLE.STUDENT, USER_ROLE.TEACHER, USER_ROLE.DEPT_ADMIN],
  "borrow‑apply.html": [USER_ROLE.STUDENT, USER_ROLE.TEACHER],
  "repair‑submit.html": [USER_ROLE.STUDENT, USER_ROLE.TEACHER],
  "repair‑manage.html": [USER_ROLE.TEACHER, USER_ROLE.DEPT_ADMIN]
};

// 页面鉴权，不在允许角色列表直接拦截，提示无权限
function checkPageAuth() {
  const pageName = window.location.pathname.split("/").pop();
  const allowRoles = pagePermission[pageName];
  if (!allowRoles || !allowRoles.includes(currentUser.role)) {
    alert("您当前角色没有访问该页面的权限");
    window.location.href = "lab‑dashboard.html";
  }
}

// 动态渲染侧边栏：根据角色移除无权限菜单DOM
function renderSidebarByRole() {
  const role = currentUser.role;
  if (role === USER_ROLE.DEPT_ADMIN) {
    // 院系管理员：移除整个【科研资源】分组
    document.querySelector("aside nav div:nth‑of‑type(2)")?.remove();
    // 移除【借用申请】菜单项
    const borrowItem = Array.from(document.querySelectorAll("aside nav a")).find(el=>el.textContent.includes("借用申请"));
    borrowItem?.remove();
    // 故障报修：院系管理员不能提交报修，保留【故障报修】仅用于跳转报修管理页面
  }
}

// 页面加载执行鉴权 + 菜单过滤
window.addEventListener("DOMContentLoaded", function(){
  checkPageAuth();
  renderSidebarByRole();
});
