import assert from "node:assert/strict"
import test from "node:test"

import { http } from "@/lib/http"

import {
  archiveAnnouncement,
  cancelAnnouncementSchedule,
  correctAnnouncement,
  createAnnouncement,
  deleteAnnouncementDraft,
  getAnnouncementDetail,
  listAnnouncements,
  publishAnnouncement,
  scheduleAnnouncement,
  updateAnnouncement,
  withdrawAnnouncement,
} from "./announcements.api"
import { announcementTargetSchema } from "./announcements.schema"
import {
  announcementTargetsToSelected,
  canArchiveAnnouncement,
  canCancelAnnouncementSchedule,
  canCorrectAnnouncement,
  canDeleteAnnouncement,
  canEditAnnouncement,
  canPublishAnnouncement,
  canScheduleAnnouncement,
  canWithdrawAnnouncement,
  getAnnouncementPriorityBadge,
  getAnnouncementStatusBadge,
  isAnnouncementExpired,
} from "./announcements.utils"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"
const ANNOUNCEMENT_ID = "22222222-2222-4222-8222-222222222222"
const BRANCH_ID = "33333333-3333-4333-8333-333333333333"

const SAMPLE_ANNOUNCEMENT = {
  id: ANNOUNCEMENT_ID,
  institute_id: INSTITUTE_ID,
  title: "Holiday notice",
  content: "Institute closed tomorrow.",
  priority: "important" as const,
  status: "draft" as const,
  channels: ["in_app" as const],
  recipient_categories: ["student" as const, "member" as const],
  attachments: [],
  revision: 1,
  created_at: "2026-12-27T05:00:00.000Z",
  updated_at: "2026-12-27T05:00:00.000Z",
  targets: [{ audience_type: "branch_students", branch_id: BRANCH_ID }],
  publication_request: null,
}

test("announcement target validation and lifecycle helpers", () => {
  assert.equal(
    announcementTargetSchema.safeParse({ audience_type: "all_students" }).success,
    true
  )
  assert.equal(
    announcementTargetSchema.safeParse({
      audience_type: "branch_students",
      branch_id: BRANCH_ID,
    }).success,
    true
  )
  assert.equal(
    announcementTargetSchema.safeParse({
      audience_type: "all_students",
      branch_id: BRANCH_ID,
    }).success,
    false
  )

  assert.equal(canEditAnnouncement("draft"), true)
  assert.equal(canEditAnnouncement("published"), false)
  assert.equal(canDeleteAnnouncement("draft"), true)
  assert.equal(canDeleteAnnouncement("scheduled"), false)
  assert.equal(canScheduleAnnouncement("draft"), true)
  assert.equal(canCancelAnnouncementSchedule("scheduled"), true)
  assert.equal(canPublishAnnouncement("draft"), true)
  assert.equal(canWithdrawAnnouncement("published"), true)
  assert.equal(canWithdrawAnnouncement("draft"), false)
  assert.equal(canCorrectAnnouncement("published"), true)
  assert.equal(canArchiveAnnouncement("archived"), false)
  assert.equal(getAnnouncementStatusBadge("withdrawn").label, "Withdrawn")
  assert.equal(getAnnouncementPriorityBadge("important").label, "Important")
  assert.equal(
    isAnnouncementExpired("2026-01-01T00:00:00.000Z", Date.parse("2026-12-27T00:00:00.000Z")),
    true
  )

  const selected = announcementTargetsToSelected([
    { audience_type: "branch_students", branch_id: BRANCH_ID },
  ])
  assert.equal(selected.length, 1)
  assert.equal(selected[0]?.label, "Branch students")
})

test("announcements API calls documented endpoints and rejects invalid UUIDs", async () => {
  const originalGet = http.get
  const originalPost = http.post
  const originalPatch = http.patch
  const originalDelete = http.delete
  const visited: string[] = []

  http.get = (async (url: string) => {
    visited.push(`GET ${url}`)
    if (url.endsWith("/announcements")) {
      return {
        data: {
          data: {
            announcements: [SAMPLE_ANNOUNCEMENT],
            pagination: { limit: 20, offset: 0, total: 1, has_more: false },
          },
        },
      }
    }
    return { data: { data: SAMPLE_ANNOUNCEMENT } }
  }) as typeof http.get

  http.post = (async (url: string) => {
    visited.push(`POST ${url}`)
    return { data: { data: SAMPLE_ANNOUNCEMENT } }
  }) as typeof http.post

  http.patch = (async (url: string) => {
    visited.push(`PATCH ${url}`)
    return { data: { data: SAMPLE_ANNOUNCEMENT } }
  }) as typeof http.patch

  http.delete = (async (url: string) => {
    visited.push(`DELETE ${url}`)
    return { data: { data: { deleted: true } } }
  }) as typeof http.delete

  try {
    const list = await listAnnouncements(INSTITUTE_ID, { status: "draft" })
    assert.equal(list.announcements.length, 1)
    await getAnnouncementDetail(INSTITUTE_ID, ANNOUNCEMENT_ID)
    await createAnnouncement(INSTITUTE_ID, {
      title: "Holiday",
      content: "Closed",
      priority: "normal",
      channels: ["in_app"],
      recipient_categories: ["student"],
      attachments: [],
      targets: [],
    })
    await updateAnnouncement(INSTITUTE_ID, ANNOUNCEMENT_ID, {
      expected_revision: 1,
      title: "Updated",
    })
    await scheduleAnnouncement(INSTITUTE_ID, ANNOUNCEMENT_ID, {
      expected_revision: 1,
      scheduled_at: "2027-01-10T09:00:00.000Z",
    })
    await cancelAnnouncementSchedule(INSTITUTE_ID, ANNOUNCEMENT_ID, {
      expected_revision: 2,
    })
    await publishAnnouncement(INSTITUTE_ID, ANNOUNCEMENT_ID, {
      idempotency_key: "pub-1",
    })
    await withdrawAnnouncement(INSTITUTE_ID, ANNOUNCEMENT_ID, {
      reason: "Corrected",
    })
    await correctAnnouncement(INSTITUTE_ID, ANNOUNCEMENT_ID)
    await archiveAnnouncement(INSTITUTE_ID, ANNOUNCEMENT_ID)
    await deleteAnnouncementDraft(INSTITUTE_ID, ANNOUNCEMENT_ID)

    assert.deepEqual(visited, [
      `GET /institutes/${INSTITUTE_ID}/announcements`,
      `GET /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}`,
      `POST /institutes/${INSTITUTE_ID}/announcements`,
      `PATCH /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}`,
      `POST /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}/schedule`,
      `POST /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}/cancel-schedule`,
      `POST /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}/publish`,
      `POST /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}/withdraw`,
      `POST /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}/correct`,
      `POST /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}/archive`,
      `DELETE /institutes/${INSTITUTE_ID}/announcements/${ANNOUNCEMENT_ID}`,
    ])

    await assert.rejects(() =>
      getAnnouncementDetail(INSTITUTE_ID, "bad-uuid")
    )
  } finally {
    http.get = originalGet
    http.post = originalPost
    http.patch = originalPatch
    http.delete = originalDelete
  }
})
