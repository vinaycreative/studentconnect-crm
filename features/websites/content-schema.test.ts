import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { branchProfilePayloadFromForm, branchProfilePayloadSchema, courseProfilePayloadFromForm, courseProfilePayloadSchema, facultyProfilePayloadFromForm, facultyProfilePayloadSchema, openingHoursSchema, revocationPayloadSchema, websiteCourseListSchema } from "./content-schema"

const id = "11111111-1111-4111-8111-111111111111"

describe("website public profile contracts", () => {
  it("keeps marketing prices separate and enforces the hidden-price contract", () => {
    const base = { short_description:"Short", description:"Details", eligibility:"Open", highlights:[], cover_asset_id:null, price_display_mode:"hidden", display_price:null, seo:{title:null,description:null,social_image_asset_id:null}, is_visible:false, display_order:0 }
    assert.equal(courseProfilePayloadSchema.safeParse(base).success, true)
    assert.equal(courseProfilePayloadSchema.safeParse({...base,display_price:50}).success, false)
    assert.equal(courseProfilePayloadSchema.safeParse({...base,price_display_mode:"fixed",display_price:-1}).success, false)
    assert.equal(courseProfilePayloadSchema.safeParse({...base,slug:"BAD SLUG"}).success, false)
  })

  it("strips course editor helpers and backend metadata from the strict save payload", () => {
    const payload = courseProfilePayloadFromForm({
      id, institute_id: id, website_id: id, slug: "neet-medical-entrance", short_description: "Focused NEET preparation",
      description: "12-month preparation for medical entrance examinations with biology-led coaching.",
      eligibility: "Contact the institute for current requirements.", highlightsText: '[{"title":"Duration","description":"12 months"}]',
      cover_asset_id: null, price_display_mode: "hidden", display_price: "", seo: { title: null, description: null, social_image_asset_id: null },
      is_visible: true, display_order: "0",
    })
    assert.deepEqual(payload.highlights, [{ title: "Duration", description: "12 months" }])
    assert.equal("highlightsText" in payload, false)
    assert.equal("website_id" in payload, false)
  })

  it("strips faculty and branch editor helpers from strict save payloads", () => {
    const faculty = facultyProfilePayloadFromForm({ id, display_name: "Teacher", designation: "Instructor", qualification: "", experience_years: "", specializationsText: "Physics, Biology", biography: "", photo_asset_id: null, is_visible: true, display_order: "0" })
    assert.deepEqual(faculty.specializations, ["Physics", "Biology"])
    assert.equal(faculty.experience_years, null)
    const branch = branchProfilePayloadFromForm({ id, description: "Main Branch", public_phone: "+919764796379", public_email: "herossix@gmail.com", whatsapp_number: "", opening_hours: "{}", maps_url: "", cover_asset_id: null, is_visible: true, display_order: "0" })
    assert.deepEqual(branch.opening_hours, {})
    assert.equal("id" in branch, false)
  })

  it("requires explicit faculty consent confirmation and rejects backend-managed fields", () => {
    const base = {display_name:"A. Professor",designation:"Tutor",qualification:"MSc",experience_years:4,specializations:["Algebra"],biography:"Public bio",photo_asset_id:null,is_visible:false,display_order:0}
    assert.equal(facultyProfilePayloadSchema.safeParse(base).success,true)
    assert.equal(facultyProfilePayloadSchema.safeParse({...base,consent_action:"confirm"}).success,true)
    assert.equal(facultyProfilePayloadSchema.safeParse({...base,consent_confirmed_at:"2025-01-01"}).success,false)
  })

  it("validates public branch contacts and opening-hour ordering", () => {
    assert.equal(openingHoursSchema.safeParse({monday:{closed:false,open:"09:00",close:"17:00"}}).success,true)
    assert.equal(openingHoursSchema.safeParse({monday:{closed:false,open:"17:00",close:"09:00"}}).success,false)
    const base={description:"",public_phone:null,public_email:null,whatsapp_number:null,opening_hours:{},maps_url:null,cover_asset_id:null,is_visible:false,display_order:0}
    assert.equal(branchProfilePayloadSchema.safeParse({...base,public_email:"bad"}).success,false)
    assert.equal(branchProfilePayloadSchema.safeParse({...base,maps_url:"javascript:alert(1)"}).success,false)
  })

  it("accepts backend-combined lists and limits emergency revocation to supported profile targets", () => {
    assert.equal(websiteCourseListSchema.safeParse({data:{courses:[{course:{id,name:"Algebra",status:"active"},available_branch_ids:[],configured:false,profile:null,eligible:true}]},pagination:{limit:50,offset:0,total:1}}).success,true)
    assert.equal(revocationPayloadSchema.safeParse({target_type:"faculty_profile",target_id:id,reason:"Consent concern"}).success,true)
    assert.equal(revocationPayloadSchema.safeParse({target_type:"asset",target_id:id,reason:"Not supported here"}).success,false)
  })
})
