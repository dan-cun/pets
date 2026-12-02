/** 生成规则引擎演示快照。根目录执行 node --import ./server/node_modules/tsx/dist/loader.mjs scripts/生成旅行快照.mts */
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  PetInputSchema,
  StandardCalcResultSchema,
} from "../shared/src/index.js";
import { petModule } from "../server/src/modules/pet/index.js";

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const directory = fileURLToPath(
  new URL("../web/src/pet-journey/offline/", import.meta.url),
);
mkdirSync(directory, { recursive: true });
for (const preset of petModule.meta.presets) {
  const input = PetInputSchema.parse({ ...preset.input, petCount: 1 });
  const result = StandardCalcResultSchema.parse(
    petModule.calculate(input, { today, fxRateHkdToRmb: 0.92 }),
  );
  writeFileSync(
    `${directory}${input.route}.json`,
    JSON.stringify(
      {
        kind: "example",
        generatedOn: today,
        title:
          input.species === "cat"
            ? "一只猫的澳门行程示例"
            : "一只狗的香港短途示例",
        input,
        result,
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );
  console.log(`${input.route}: ${result.verdict.headline}`);
}
