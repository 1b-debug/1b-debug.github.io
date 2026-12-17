async (page) => {
  const ensure = (ok, key) => {
    if (!ok) throw Error(key);
  };
  const ready = () => page.waitForSelector("#stats0");
  const snap = async (name) =>
    page.screenshot({ path: "output/playwright/" + name + ".png" });
  await page.setViewportSize({ width: 1400, height: 910 });
  await ready();
  await page.waitForSelector("#trial");
  const change = () => page.textContent("#trialTable tbody tr:last-child td:last-child");
  ensure(await change() === "+0.157", "primary");
  await snap("home");
  await page.selectOption("#trial", "half");
  ensure(await change() === "-1.364", "half");
  await page.locator("#tracking").screenshot({path:"output/playwright/tracking.png"});
  await page.waitForSelector("#mode");
  await page.selectOption("#mode", "sparse");
  await page
    .locator("#counts")
    .screenshot({ path: "output/playwright/kitti.png" });
  ensure((await page.locator("#countCharts svg").count()) === 3, "KITTI");
  await page.evaluate(async () => {
    const v = document.querySelector("video");
    v.muted = true;
    await v.play();
  });
  await page.waitForFunction(
    () => document.querySelector("video").currentTime > 0,
  );
  await page.evaluate(() => document.querySelector("video").pause());
  for (const [i, expected] of [
    [15, "6.16 m"],
    [0, "12.16 m"],
    [31, "-0.35 m"],
  ]) {
    await page.locator("#seek").evaluate((e, v) => {
      e.value = v;
      e.dispatchEvent(new Event("input"));
    }, i);
    ensure(
      (await page.textContent("#state0")).includes(expected),
      "raw clearance",
    );
  }
  await page.setViewportSize({width:1400,height:1900});
  await page.evaluate(() => document.querySelector("#demo").scrollIntoView({behavior:"instant"}));
  await page
    .locator("#stage")
    .screenshot({ path: "output/playwright/compare.png" });
  await page.setViewportSize({width:1400,height:910});
  await page.click("#next");
  ensure((await page.textContent("#cam0")).includes("无此帧"), "missing frame");
  await page.click("[data-case=recovery]");
  await ready();
  ensure((await page.textContent("#clock")).startsWith("#29 "), "recovery");
  await page.click("#next");
  await page.focus("body");
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("ArrowRight");
  ensure((await page.textContent("#clock")).startsWith("#31 "), "keyboard");
  await page.click("#lang");
  await ready();
  await page.locator("#home").screenshot({path:"output/playwright/en-home.png"});
  ensure(
    (await page.textContent("#clock")).startsWith("#31 ") &&
      (await page.getAttribute("html", "lang")) === "en",
    "language",
  );
  await page.goBack();
  await ready();
  await page.waitForSelector("#trial");
  ensure(await change() === "-1.364", "trial after back");
  await page.waitForSelector("#mode");
  ensure((await page.inputValue("#mode")) === "sparse", "mode after back");
  await page.click("[data-case=gain]");
  await ready();
  await page.selectOption("#b", "off");
  await ready();
  await page.click('[data-op="+"]');
  await page.click('[data-op="l"]');
  await page.click('[data-op="reset"]');
  await page.selectOption("#speed", "2");
  await page.click("#play");
  await page.waitForTimeout(350);
  await page.click("#play");
  ensure((await page.inputValue("#seek")) > 23, "play");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#home").screenshot({path:"output/playwright/mobile-home.png"});
  await page.locator("#tracking").screenshot({path:"output/playwright/mobile-results.png"});
  await page.locator("#demo").scrollIntoViewIfNeeded();
  await page.evaluate(() =>
    document.querySelector("#demo").scrollIntoView({ behavior: "instant" }),
  );
  await snap("mobile");
  ensure(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "mobile width",
  );
  await page.click("[data-case=impact]");
  await ready();
  await page.evaluate(() =>
    document.querySelector("#demo").scrollIntoView({ behavior: "instant" }),
  );
  await snap("mobile-double");
  ensure(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "compare width",
  );
  await page.route("**/data/*-joint.json", (r) =>
    r.fulfill({ status: 200, body: "[]" }),
  );
  await page.click("[data-case=gain]");
  await page.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("不可用"),
  );
  await page.route("**/data/*-outage.json", (r) => r.abort());
  await page.click("[data-case=recovery]");
  await page.waitForFunction(() =>
    document.querySelector("#status").textContent.includes("不可用"),
  );
  await page.unrouteAll();
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(new URL("?lang=en&trial=dark&frame=29&scene=brake&condition=outage&a=F&b=QI#demo",page.url()).href);
  await ready();
  await page.waitForSelector("#trial");
  ensure((await page.textContent("#clock")).startsWith("#29 ") && await change() === "+1.003", "deep link");
  ensure(await page.locator("#stage svg").count() === 8, "no WebGL");
  await page.waitForFunction(() => Math.abs(document.querySelector("#demo").getBoundingClientRect().top) < 40);
  await snap("en-mobile");
  await page.selectOption("#target0", {index:1});
  await page.click("#trail");
  await page.click("#truth");
  ensure(page.url().includes("truth=0&trail=0") && !page.url().includes("id0=auto"), "target and overlays");
  await page.route("**/data/paired.json", r => r.fulfill({status:200,body:"{}"}));
  await page.reload();
  await ready();
  await page.waitForFunction(() => document.querySelector("#trialTools").textContent.includes("unavailable"));
  return "passed";
}
