import { test } from "node:test";
import assert from "node:assert/strict";
import { moderationFlags } from "../src/utils/moderation.js";

const reasons = (...texts) => moderationFlags(...texts).map((f) => f.reason);

test("không gắn cờ nhầm câu 'Việt Nam từ 2015' (lỗi của bản cũ)", () => {
  assert.deepEqual(reasons("Công ty hoạt động tại Việt Nam từ 2015, tuyển lập trình viên"), []);
});

test("không gắn cờ khi tuyển cả nam và nữ", () => {
  assert.deepEqual(reasons("Tuyển nam/nữ, không yêu cầu kinh nghiệm"), []);
  assert.deepEqual(reasons("Ưu tiên nam hoặc nữ có kinh nghiệm"), []);
});

test("gắn cờ giới tính, độ tuổi, ngoại hình", () => {
  const found = reasons("Yêu cầu: ưu tiên nam, dưới 30 tuổi, ngoại hình ưa nhìn");
  assert.deepEqual(found, ["Yêu cầu/ưu tiên giới tính", "Giới hạn độ tuổi", "Yêu cầu ngoại hình"]);
});

test("gắn cờ khoảng tuổi và chữ hoa", () => {
  assert.deepEqual(reasons("ỨNG VIÊN TỪ 22 - 28 TUỔI"), ["Giới hạn độ tuổi"]);
  assert.deepEqual(reasons("Chỉ tuyển nữ"), ["Yêu cầu/ưu tiên giới tính"]);
});

test("chuẩn hoá Unicode tổ hợp (NFD) trước khi so khớp", () => {
  assert.deepEqual(reasons("ưu tiên nam".normalize("NFD")), ["Yêu cầu/ưu tiên giới tính"]);
});
