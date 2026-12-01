import { asyncHandler } from "../../shared/asyncHandler.js";
import * as templateService from "./template.service.js";

export const list = asyncHandler(async (req, res) => {
  const templates = await templateService.listActive();
  res.json({
    success: true,
    templates,
    message: "Templates fetched successfully",
  });
});

export const getById = asyncHandler(async (req, res) => {
  const template = await templateService.getActive(req.params.id);
  res.json({ success: true, template, message: "Template fetched successfully" });
});

export const seed = asyncHandler(async (req, res) => {
  const { count } = await templateService.seed(req.body.templates);
  res.json({
    success: true,
    message: "Templates seeded successfully",
    count,
  });
});
