require("dotenv").config();

const inlineMasroofiConfig = ({ types }) => ({
  visitor: {
    MemberExpression(path) {
      const { object, property, computed } = path.node;
      if (
        object.type !== "MemberExpression" ||
        object.object.type !== "Identifier" ||
        object.object.name !== "process" ||
        object.property.type !== "Identifier" ||
        object.property.name !== "env"
      ) return;
      const key = computed && property.type === "StringLiteral"
        ? property.value
        : !computed && property.type === "Identifier"
          ? property.name
          : null;
      if (!key?.startsWith("MASROOFI_")) return;
      path.replaceWith(types.stringLiteral(process.env[key] ?? ""));
    },
  },
});

module.exports = function (api) {
  api.cache(true);

  return {
    presets: ["module:@react-native/babel-preset", "nativewind/babel"],
    plugins: [
      ["module-resolver", { root: ["./"], alias: { "@": "./" } }],
      inlineMasroofiConfig,
      "react-native-worklets/plugin",
    ],
  };
};
