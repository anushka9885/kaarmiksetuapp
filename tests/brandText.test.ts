import test from "node:test";
import assert from "node:assert/strict";
import { normalizeBrandText, SUPPORT_EMAIL } from "../src/lib/brandText.ts";

test("normalizeBrandText replaces KaamSetu variants across streamed chunks and updates support email", () => {
  assert.equal(
    normalizeBrandText("Hello ANUSHKA! 😊 Welcome to KaamSetu."),
    "Hello ANUSHKA! 😊 Welcome to KaarmikSetu."
  );
  assert.equal(
    normalizeBrandText("Welcome to Kaam Setu — contact kaamsetu.support@gmail.com"),
    `Welcome to KaarmikSetu — contact ${SUPPORT_EMAIL}`
  );
  assert.equal(
    normalizeBrandText("Already KaarmikSetu!"),
    "Already KaarmikSetu!"
  );

  // Simulating SSE chunks where "Kaam" and "Setu" arrive in separate chunks
  let streamed = "";
  for (const chunk of ["Welcome to Kaam", "Setu.", " Email kaam", "setu.support@gmail.com"]) {
    streamed = normalizeBrandText(streamed + chunk);
  }
  assert.equal(
    streamed,
    "Welcome to KaarmikSetu. Email kaarmiksetu.support@gmail.com"
  );
});
