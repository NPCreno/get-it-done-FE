import { apiClient, apiPath } from "@/lib/apiClient";
import {
  BoardFiltersSchema,
  ProjectListItemSchema,
  ProjectSchema,
  ProjectsOverviewSchema,
  ProjectSummarySchema,
  SavedDescriptionSchema,
} from "../contracts/responses";
import {
  CreateProjectRequestSchema,
  PutBoardFiltersRequestSchema,
  SaveDescriptionRequestSchema,
  type SaveDescriptionRequest,
  SetProjectStatusRequestSchema,
  UpdateProjectRequestSchema,
  type PutBoardFiltersRequest,
} from "../contracts/requests";
import type { ProjectStatus } from "../contracts/enums";
import { boardFiltersPath, projectDescriptionPath, projectPath, projectSummaryPath, projectsOverviewPath } from "./paths";
import type { CreateProjectDraft, UpdateProjectDraft } from "../contracts/mappers";

// The owner comes from the token; nothing here takes a user id for writes.
export const createProject = (payload: CreateProjectDraft) =>
  apiClient("/projects/create", {
    method: "POST",
    body: payload,
    requestSchema: CreateProjectRequestSchema,
    fallbackError: "Failed to create project",
  });

export const getProjectsForUser = (userId: string, opts?: { signal?: AbortSignal }) =>
  apiClient(apiPath`/projects/getAll/${userId}`, {
    schema: ProjectListItemSchema.array(),
    signal: opts?.signal,
    fallbackError: "Failed to load projects",
  });

export const getProjectById = (projectId: string, opts?: { signal?: AbortSignal }) =>
  apiClient(apiPath`/projects/${projectId}`, {
    signal: opts?.signal,
    schema: ProjectSchema,
    fallbackError: "Failed to load project",
  });

export const updateProject = (projectId: string, payload: UpdateProjectDraft) =>
  apiClient(apiPath`/projects/${projectId}`, {
    method: "PATCH",
    body: payload,
    requestSchema: UpdateProjectRequestSchema,
    fallbackError: "Failed to update project",
  });

/** FEAT-30: the description alone, saved with a check (the owner only). */
export const saveProjectDescription = (projectId: string, body: SaveDescriptionRequest) =>
  apiClient(projectDescriptionPath(projectId), {
    method: "PUT",
    body,
    requestSchema: SaveDescriptionRequestSchema,
    schema: SavedDescriptionSchema,
    fallbackError: "Failed to save the description",
  });

export const deleteProjectById = (projectId: string) =>
  apiClient(apiPath`/projects/${projectId}`, {
    method: "DELETE",
    fallbackError: "Failed to delete project",
  });

/** R3 (RB-1): the projects list. `tz` is the browser's IANA zone (week and month buckets). */
export const getProjectsOverview = (tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(projectsOverviewPath(), {
    query: { tz },
    schema: ProjectsOverviewSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load projects",
  });

/** R3 (RB-1): the project page. A stranger, a missing and a deleted project are all 404. */
export const getProjectSummary = (projectId: string, tz: string, opts?: { signal?: AbortSignal }) =>
  apiClient(projectSummaryPath(projectId), {
    query: { tz },
    schema: ProjectSummarySchema,
    signal: opts?.signal,
    fallbackError: "Failed to load project",
  });

/** R3: mark a project finished, archived or active again (owner only). */
export const setProjectStatus = (projectId: string, status: ProjectStatus) =>
  apiClient(projectPath(projectId), {
    method: "PATCH",
    body: { status },
    requestSchema: SetProjectStatusRequestSchema,
    fallbackError: "Failed to update project",
  });

/** FEAT-15 boards: my saved filters and sort for one board (defaults when never saved). 404 = not my board. */
export const getBoardFilters = (projectId: string, opts?: { signal?: AbortSignal }) =>
  apiClient(boardFiltersPath(projectId), {
    schema: BoardFiltersSchema,
    signal: opts?.signal,
    fallbackError: "Failed to load the board's filters",
  });

/** FEAT-15 boards: replace my saved filters and sort for one board. */
export const putBoardFilters = (projectId: string, body: PutBoardFiltersRequest, asUser?: string) =>
  apiClient(boardFiltersPath(projectId), {
    method: "PUT",
    body,
    asUser,
    requestSchema: PutBoardFiltersRequestSchema,
    schema: BoardFiltersSchema,
    fallbackError: "Failed to save the board's filters",
  });
