export default [
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: "module",
    },
    rules: {
      quotes: ["error", "single"], // 改为 single 允许单引号
      semi: ["error", "always"],
      "no-unused-vars": ["error"], // 禁止未使用的变量
      "no-undef": ["error"], // 禁止未声明的变量
      "no-console": ["warn"], // 警告 console 使用
      "eqeqeq": ["error", "always"], // 强制使用全等
      "no-var": ["error"], // 禁止使用 var
      "prefer-const": ["error"], // 优先使用 const
      "curly": ["error", "all"], // 强制所有控制语句使用大括号
      "no-multiple-empty-lines": ["error", { max: 1, maxEOF: 1 }], // 限制连续空行
      "no-trailing-spaces": ["error"], // 禁止行尾空格
      "comma-dangle": ["error", "always-multiline"], // 多行对象/数组最后必须有逗号
      "indent": ["error", 2], // 两空格缩进
      "object-curly-spacing": ["error", "always"], // 对象大括号前后必须有空格
      "array-bracket-spacing": ["error", "never"], // 数组括号前后不能有空格
      "space-before-blocks": ["error", "always"], // 块前必须有空格
      "keyword-spacing": ["error", { "before": true, "after": true }], // 关键字前后空格
      "no-extra-semi": ["error"], // 禁止多余的分号
      "no-empty": ["error"], // 禁止空块语句
      "no-shadow": ["error"], // 禁止变量声明覆盖外层作用域变量
    },
  },
];