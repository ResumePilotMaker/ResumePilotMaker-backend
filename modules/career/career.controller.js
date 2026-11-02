import { asyncHandler } from "../../shared/asyncHandler.js";
import * as careerService from "./career.service.js";

export const jobs = asyncHandler(async (req, res) => {
  const { jobs, source } = await careerService.getJobs({
    query: req.query.q,
    location: req.query.location,
    mode: req.query.mode,
    skill: req.query.skill,
  });
  res.json({
    success: true,
    jobs,
    source,
    message: "Career opportunities fetched successfully",
  });
});

export const analyse = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    analysis: careerService.analyseResume(req.body.resume),
    source: "deterministic",
    message: "Resume analysis completed successfully",
  });
});

export const analysePdf = asyncHandler(async (req, res) => {
  const analysis =
    req.file.mimetype === "application/pdf"
      ? await careerService.analysePdf(req.file)
      : await careerService.analyseDocx(req.file);
  res.json({
    success: true,
    analysis,
    message: "Resume document analysis completed successfully",
  });
});
