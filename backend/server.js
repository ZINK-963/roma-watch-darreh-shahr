const app = require("./src/app");
const { port } = require("./src/config");
const host = process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");

app.listen(port, host, () => {
  console.log(`روما واچ بک‌اند روی پورت ${port} در حال اجراست`);
  console.log(`http://${host}:${port}`);
});
