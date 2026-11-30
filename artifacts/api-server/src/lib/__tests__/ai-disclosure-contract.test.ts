import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AssistWritingBody,
  DraftFromCallTranscriptBody,
  TranscribeAudioBody,
} from "@workspace/api-zod";

const disclosureContracts = [
  {
    name: "writing assistance",
    schema: AssistWritingBody,
    body: {
      action: "draft",
      text: "Synthetic contract-test text.",
      language: "en",
    },
  },
  {
    name: "dictation transcription",
    schema: TranscribeAudioBody,
    body: {
      audio: "c3ludGhldGljLWF1ZGlv",
      mimeType: "audio/wav",
      language: "en",
    },
  },
  {
    name: "transcript drafting",
    schema: DraftFromCallTranscriptBody,
    body: {
      templateId: "synthetic-template",
      language: "en",
    },
  },
] as const;

for (const { name, schema, body } of disclosureContracts) {
  test(`generated ${name} validator requires literal true disclosure acknowledgement`, () => {
    assert.equal(
      schema.safeParse({ ...body, dataUseAcknowledged: true }).success,
      true,
      "the request must accept an explicit boolean true",
    );
    assert.equal(
      schema.safeParse(body).success,
      false,
      "the request must reject a missing acknowledgement",
    );

    for (const value of [false, "true", 1, null]) {
      assert.equal(
        schema.safeParse({ ...body, dataUseAcknowledged: value }).success,
        false,
        `the request must reject ${JSON.stringify(value)}`,
      );
    }
  });
}
