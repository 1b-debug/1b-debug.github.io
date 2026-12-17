async (page) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForSelector("#stats1");
  await page.addStyleTag({
    content: `
 body{background:#10232d;color:#deefed}
 header,#home,#demo>*:not(#stage),section:not(#demo),.board p,.board select,.board label,.view:nth-child(-n+2){display:none!important}
 main,#demo{max-width:none;margin:0;padding:0;border:none}
 #stage{position:fixed;left:0;top:0;width:1280px;padding:12px 46px 0}
 .views{height:554px;gap:0;grid-template-rows:277px 277px}
 .view svg{height:277px}
 .board .row{font-size:20px}
 #sub{position:fixed;bottom:0;left:0;width:1280px;height:94px;padding:12px 60px;background:#16393c;font-size:20px}
 `,
  });
  await page.evaluate(() =>
    document.body.insertAdjacentHTML("beforeend", '<div id="sub"></div>'),
  );
  const keys = ["impact", "gain", "recovery"];
  let count = 0;
  for (let idx = 0; idx < 3; idx++) {
    await page.evaluate(
      (k) => document.querySelector("[data-case=" + k + "]").click(),
      keys[idx],
    );
    await page.waitForSelector("#stats1", { state: "attached" });
    for (let i = 0; i < [32, 41, 36][idx]; i++) {
      await page.evaluate(
        ([i, j]) => {
          const seek = document.querySelector("#seek");
          seek.value = i;
          seek.dispatchEvent(new Event("input"));
          const sub = [
            [
              "车辆汇入 · 理想感知组在 3.1 秒碰撞",
              "Merge · contact at 3.1 s with ideal sensing",
            ],
            [
              "前车制动 · 1 至 4 秒同时增大两路噪声和丢包率",
              "Braking · joint noise and losses from 1 to 4 s",
            ],
            [
              "前车制动 · 雷达中断后在 2.9 秒恢复，感知恢复不保证间距改善",
              "Braking · LiDAR returns at 2.9 s. Recovery does not guarantee a larger gap.",
            ],
          ][j];
          document.querySelector("#sub").innerHTML =
            "H4 · " +
            (i / 10).toFixed(1) +
            " s　 /　 框级仿真　 /　" +
            sub[0] +
            "<br>Box simulation　 /　" +
            sub[1];
        },
        [i, idx],
      );
      await page.screenshot({
        path:
          "output/playwright/movie" + String(count++).padStart(3, "0") + ".png",
      });
    }
  }
  return count;
}
