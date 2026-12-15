-- Independent of LMS publication and payment eligibility. No changes to existing rows.
CREATE TABLE "programmes" (
  "id" UUID PRIMARY KEY,
  "slug" TEXT NOT NULL UNIQUE,
  "title" TEXT NOT NULL,
  "type" TEXT NOT NULL CHECK ("type" IN ('skill_course','career_track','advanced_cert','campus_bootcamp')),
  "category" TEXT NOT NULL,
  "audience" TEXT[] NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft' CHECK ("status" IN ('draft','published')),
  "is_featured" BOOLEAN NOT NULL DEFAULT false,
  "display_order" INTEGER NOT NULL DEFAULT 0,
  "fee_inr" INTEGER NOT NULL CHECK ("fee_inr" IN (499,4999,11999)),
  "duration_label" TEXT NOT NULL,
  "next_batch_date" TEXT,
  "seat_limit" INTEGER CHECK ("seat_limit" > 0),
  "checkout_kind" TEXT,
  "checkout_slug" TEXT,
  "hero_image_url" TEXT NOT NULL,
  "short_summary" TEXT NOT NULL,
  "key_outcomes" TEXT[] NOT NULL,
  "tools_stack" TEXT[] NOT NULL,
  "curriculum_modules" JSONB NOT NULL,
  "capstone_project" JSONB NOT NULL,
  "faqs" JSONB NOT NULL,
  "target_roles" TEXT[] NOT NULL,
  "tuition_slot" TEXT UNIQUE,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (("checkout_kind" IS NULL) = ("checkout_slug" IS NULL)),
  CHECK ("tuition_slot" IS NULL OR
    ("tuition_slot" = 'workshop' AND "type" = 'skill_course' AND "fee_inr" = 499) OR
    ("tuition_slot" = 'builder' AND "type" = 'career_track' AND "fee_inr" = 4999) OR
    ("tuition_slot" = 'full' AND "type" = 'career_track' AND "fee_inr" = 11999) OR
    ("tuition_slot" = 'campus' AND "type" = 'campus_bootcamp' AND "fee_inr" = 499))
);
CREATE INDEX "programmes_status_display_order_slug_idx" ON "programmes" ("status","display_order","slug");

-- The server owns publication and enrolment. Do not expose drafts or allow
-- direct writes through Supabase's public schema roles.
ALTER TABLE "programmes" ENABLE ROW LEVEL SECURITY;

-- Move the owner-approved launch content into editable records once.
-- No synthetic certifications, admissions, payment targets or test courses.
INSERT INTO "programmes" (id, slug, title, type, category, audience, status, is_featured, display_order, fee_inr, duration_label, next_batch_date, seat_limit, checkout_kind, checkout_slug, hero_image_url, short_summary, key_outcomes, tools_stack, curriculum_modules, capstone_project, faqs, target_roles, tuition_slot)
SELECT gen_random_uuid(), slug, title, type, category, audience, status, is_featured, display_order, fee_inr, duration_label, next_batch_date, seat_limit, checkout_kind, checkout_slug, hero_image_url, short_summary, key_outcomes, tools_stack, curriculum_modules, capstone_project, faqs, target_roles, tuition_slot
FROM jsonb_populate_recordset(NULL::"programmes", $launch$
[
  {
    "slug": "weekend-workshop",
    "title": "2-Day Live Weekend Workshop",
    "type": "skill_course",
    "category": "Data & AI",
    "audience": [
      "College Student",
      "Graduate",
      "Working Pro"
    ],
    "status": "published",
    "is_featured": true,
    "display_order": 10,
    "fee_inr": 499,
    "duration_label": "2 days",
    "next_batch_date": "2026-12-26",
    "seat_limit": null,
    "checkout_kind": "workshop",
    "checkout_slug": "founding-applied-work-sprint",
    "hero_image_url": "/images/hero-studio.jpg",
    "short_summary": "Work with a retail dataset, write a SQL query and check an AI summary against the result.",
    "key_outcomes": [
      "Write a query that reconciles orders and refunds.",
      "Publish a mini-app with verifiable figures."
    ],
    "tools_stack": [
      "SkyLab",
      "SQL",
      "GitHub"
    ],
    "curriculum_modules": [
      {
        "title": "Sales and returns",
        "period": "Day 1",
        "topics": [
          "Join order tables",
          "Check returns and calculate net revenue"
        ],
        "deliverable": "Write a query that reconciles orders and refunds."
      },
      {
        "title": "Publish the result",
        "period": "Day 2",
        "topics": [
          "Check the summary against SQL",
          "Document the result on GitHub"
        ],
        "deliverable": "Publish a mini-app with verifiable figures."
      }
    ],
    "capstone_project": {
      "title": "Retail revenue mini-app",
      "description": "A retail revenue mini-app with an AI summary that links back to the SQL.",
      "preview_image_url": "/images/hero-studio.jpg"
    },
    "faqs": [
      {
        "question": "How do I join?",
        "answer": "Check the published batch and fee before paying. If enrolment is closed, ask about the next batch on WhatsApp."
      },
      {
        "question": "What will I build?",
        "answer": "A retail revenue mini-app with an AI summary that links back to the SQL."
      },
      {
        "question": "Can I request a refund?",
        "answer": "Email support@skylent.live within 24 hours of Session 1 for a full refund."
      }
    ],
    "target_roles": [
      "Data Analyst",
      "Business Analyst"
    ],
    "tuition_slot": "workshop"
  },
  {
    "slug": "analytics-sql",
    "title": "Data Analytics & SQL",
    "type": "skill_course",
    "category": "Data & AI",
    "audience": [
      "College Student",
      "Graduate",
      "Working Pro"
    ],
    "status": "published",
    "is_featured": true,
    "display_order": 11,
    "fee_inr": 4999,
    "duration_label": "6 weeks",
    "next_batch_date": null,
    "seat_limit": null,
    "checkout_kind": null,
    "checkout_slug": null,
    "hero_image_url": "/images/data-analytics.jpg",
    "short_summary": "Turn business data into clear reports, dashboards and evidence-based decisions.",
    "key_outcomes": [
      "Define Power BI measures with DAX.",
      "Build a retail dashboard and check its totals.",
      "Publish the SQL repository and present the dashboard."
    ],
    "tools_stack": [
      "Excel",
      "SQL",
      "Power BI",
      "Python Basics"
    ],
    "curriculum_modules": [
      {
        "title": "Join order tables and handle missing values",
        "period": "Week 1",
        "topics": [
          "Order keys",
          "Null handling and unmatched rows"
        ],
        "deliverable": "A joined order extract with missing records flagged."
      },
      {
        "title": "Measure retention with CTEs and window functions",
        "period": "Week 2",
        "topics": [
          "Customer cohorts",
          "Retention windows and CTEs"
        ],
        "deliverable": "A repeat-purchase table by cohort and month."
      },
      {
        "title": "Clean repeatable extracts in Python and pandas",
        "period": "Week 3",
        "topics": [
          "Data types in pandas",
          "Duplicates and invalid dates"
        ],
        "deliverable": "A reusable Python cleaning script and its output."
      },
      {
        "title": "Define Power BI measures with DAX",
        "period": "Week 4",
        "topics": [
          "DAX filter context",
          "Revenue and return measures"
        ],
        "deliverable": "Documented measures with a worked example."
      },
      {
        "title": "Build a retail dashboard and check its totals",
        "period": "Week 5",
        "topics": [
          "Retail KPIs",
          "Reconciliation with SQL"
        ],
        "deliverable": "A dashboard with a check against source totals."
      },
      {
        "title": "Publish the SQL repository and present the dashboard",
        "period": "Week 6",
        "topics": [
          "SQL repository structure",
          "Explaining dashboard decisions"
        ],
        "deliverable": "A GitHub repository and a walkthrough of the retail dashboard."
      }
    ],
    "capstone_project": {
      "title": "Retail & Operations KPI Dashboard",
      "description": "An executive Power BI dashboard with a reproducible SQL repository.",
      "preview_image_url": "/images/data-analytics.jpg"
    },
    "faqs": [
      {
        "question": "How do I join?",
        "answer": "Check the published batch and fee before paying. If enrolment is closed, ask about the next batch on WhatsApp."
      },
      {
        "question": "What will I build?",
        "answer": "An executive Power BI dashboard with a reproducible SQL repository."
      },
      {
        "question": "Can I request a refund?",
        "answer": "Email support@skylent.live within 24 hours of Session 1 for a full refund."
      }
    ],
    "target_roles": [
      "Data Analyst",
      "Business Analyst"
    ],
    "tuition_slot": null
  },
  {
    "slug": "analytics-generative-ai",
    "title": "Data Analytics with Generative AI",
    "type": "skill_course",
    "category": "Data & AI",
    "audience": [
      "College Student",
      "Graduate",
      "Working Pro"
    ],
    "status": "published",
    "is_featured": false,
    "display_order": 12,
    "fee_inr": 4999,
    "duration_label": "6 weeks",
    "next_batch_date": null,
    "seat_limit": null,
    "checkout_kind": null,
    "checkout_slug": null,
    "hero_image_url": "/images/genai-workspace.jpg",
    "short_summary": "Explore how analytics and AI workflows can automate reporting and help explain business insights.",
    "key_outcomes": [
      "Automate a weekly business brief.",
      "Test the assistant for unsupported claims.",
      "Deploy the assistant and address review comments."
    ],
    "tools_stack": [
      "SQL",
      "Python",
      "Power BI",
      "GenAI Workflows"
    ],
    "curriculum_modules": [
      {
        "title": "Extract structured JSON from text",
        "period": "Week 1",
        "topics": [
          "Field definitions",
          "Required fields and invalid JSON"
        ],
        "deliverable": "A validated JSON example and a rejected example."
      },
      {
        "title": "Verify each result against a SQL query",
        "period": "Week 2",
        "topics": [
          "Source metrics",
          "Checking generated figures"
        ],
        "deliverable": "A table matching each claim to its source query."
      },
      {
        "title": "Connect a Python reporting script to an AI model",
        "period": "Week 3",
        "topics": [
          "Prompt inputs",
          "Handling missing responses"
        ],
        "deliverable": "A repeatable Python report with a sample input."
      },
      {
        "title": "Automate a weekly business brief",
        "period": "Week 4",
        "topics": [
          "Report structure",
          "Reusing the reporting period"
        ],
        "deliverable": "A weekly brief generated from the verified results."
      },
      {
        "title": "Test the assistant for unsupported claims",
        "period": "Week 5",
        "topics": [
          "Unsupported statements",
          "Missing evidence and edge cases"
        ],
        "deliverable": "A test set with expected outcomes and corrections."
      },
      {
        "title": "Deploy the assistant and address review comments",
        "period": "Week 6",
        "topics": [
          "Deployment checks",
          "Resolving reviewer comments"
        ],
        "deliverable": "A deployed assistant with a review log."
      }
    ],
    "capstone_project": {
      "title": "Automated AI Reporting Assistant",
      "description": "A business data assistant that answers questions and cites the underlying rows.",
      "preview_image_url": "/images/genai-workspace.jpg"
    },
    "faqs": [
      {
        "question": "How do I join?",
        "answer": "Check the published batch and fee before paying. If enrolment is closed, ask about the next batch on WhatsApp."
      },
      {
        "question": "What will I build?",
        "answer": "A business data assistant that answers questions and cites the underlying rows."
      },
      {
        "question": "Can I request a refund?",
        "answer": "Email support@skylent.live within 24 hours of Session 1 for a full refund."
      }
    ],
    "target_roles": [
      "AI-Enabled Data Analyst",
      "BI Engineer"
    ],
    "tuition_slot": null
  },
  {
    "slug": "full-stack-engineering",
    "title": "Full Stack Engineering (React & Node)",
    "type": "skill_course",
    "category": "Full Stack",
    "audience": [
      "College Student",
      "Graduate",
      "Working Pro"
    ],
    "status": "published",
    "is_featured": true,
    "display_order": 13,
    "fee_inr": 4999,
    "duration_label": "6 weeks",
    "next_batch_date": null,
    "seat_limit": null,
    "checkout_kind": null,
    "checkout_slug": null,
    "hero_image_url": "/images/full-stack-dev.jpg",
    "short_summary": "Build web interfaces, server APIs and database-backed applications with a focus on practical engineering.",
    "key_outcomes": [
      "Add PostgreSQL and authenticated sessions.",
      "Test user permissions and open a pull request.",
      "Resolve review comments and deploy the app."
    ],
    "tools_stack": [
      "React",
      "Node.js",
      "REST APIs",
      "PostgreSQL",
      "Git"
    ],
    "curriculum_modules": [
      {
        "title": "Model application state in React",
        "period": "Week 1",
        "topics": [
          "Component boundaries",
          "Local state and forms"
        ],
        "deliverable": "A working React screen with editable state."
      },
      {
        "title": "Connect the interface to a REST API",
        "period": "Week 2",
        "topics": [
          "Request and response shapes",
          "Loading and error states"
        ],
        "deliverable": "A screen that handles a successful and a failed request."
      },
      {
        "title": "Build Node.js routes with Express",
        "period": "Week 3",
        "topics": [
          "Express routing",
          "Input validation"
        ],
        "deliverable": "An API with example requests and responses."
      },
      {
        "title": "Add PostgreSQL and authenticated sessions",
        "period": "Week 4",
        "topics": [
          "Relational data",
          "Session management"
        ],
        "deliverable": "A signed-in user flow with persistent data."
      },
      {
        "title": "Test user permissions and open a pull request",
        "period": "Week 5",
        "topics": [
          "Permission boundaries",
          "Regression cases"
        ],
        "deliverable": "A pull request with access tests and results."
      },
      {
        "title": "Resolve review comments and deploy the app",
        "period": "Week 6",
        "topics": [
          "Review feedback",
          "Production smoke checks"
        ],
        "deliverable": "A deployed app and instructions to reproduce the build."
      }
    ],
    "capstone_project": {
      "title": "Deployed Multi-User SaaS Web App",
      "description": "A multi-user project tracker with sign-in, PostgreSQL and a live URL.",
      "preview_image_url": "/images/full-stack-dev.jpg"
    },
    "faqs": [
      {
        "question": "How do I join?",
        "answer": "Check the published batch and fee before paying. If enrolment is closed, ask about the next batch on WhatsApp."
      },
      {
        "question": "What will I build?",
        "answer": "A multi-user project tracker with sign-in, PostgreSQL and a live URL."
      },
      {
        "question": "Can I request a refund?",
        "answer": "Email support@skylent.live within 24 hours of Session 1 for a full refund."
      }
    ],
    "target_roles": [
      "Full Stack Developer",
      "Frontend/Backend Dev"
    ],
    "tuition_slot": null
  },
  {
    "slug": "product-management-foundations",
    "title": "Product Management Foundations",
    "type": "skill_course",
    "category": "Product",
    "audience": [
      "College Student",
      "Graduate",
      "Working Pro"
    ],
    "status": "published",
    "is_featured": false,
    "display_order": 14,
    "fee_inr": 4999,
    "duration_label": "6 weeks",
    "next_batch_date": null,
    "seat_limit": null,
    "checkout_kind": null,
    "checkout_slug": null,
    "hero_image_url": "/images/product-management.jpg",
    "short_summary": "Investigate user needs, prioritise product decisions and translate evidence into a testable launch specification.",
    "key_outcomes": [
      "Write a product requirements document.",
      "Define funnel metrics and a launch test.",
      "Present the decision and defend the trade-offs."
    ],
    "tools_stack": [
      "PRDs",
      "Product Metrics",
      "User Research",
      "SQL Basics",
      "AI Prototyping"
    ],
    "curriculum_modules": [
      {
        "title": "Interview users and define a problem",
        "period": "Week 1",
        "topics": [
          "Interview prompts",
          "Evidence and assumptions"
        ],
        "deliverable": "A problem statement supported by interview notes."
      },
      {
        "title": "Map friction in an existing product",
        "period": "Week 2",
        "topics": [
          "User journeys",
          "Drop-off points"
        ],
        "deliverable": "An annotated journey with one prioritised problem."
      },
      {
        "title": "Sketch and test wireframes",
        "period": "Week 3",
        "topics": [
          "Alternative layouts",
          "Usability feedback"
        ],
        "deliverable": "A revised wireframe with a decision log."
      },
      {
        "title": "Write a product requirements document",
        "period": "Week 4",
        "topics": [
          "Feature scope",
          "Acceptance criteria"
        ],
        "deliverable": "A concise requirements document with testable criteria."
      },
      {
        "title": "Define funnel metrics and a launch test",
        "period": "Week 5",
        "topics": [
          "Funnel stages",
          "Success measures and guardrails"
        ],
        "deliverable": "A launch experiment with a measurable decision rule."
      },
      {
        "title": "Present the decision and defend the trade-offs",
        "period": "Week 6",
        "topics": [
          "Product trade-offs",
          "Evidence for a recommendation"
        ],
        "deliverable": "A product brief ready for a review discussion."
      }
    ],
    "capstone_project": {
      "title": "Live Product Case Study & Prototype",
      "description": "A product teardown with tested wireframes, a requirements document and launch metrics.",
      "preview_image_url": "/images/product-management.jpg"
    },
    "faqs": [
      {
        "question": "How do I join?",
        "answer": "Check the published batch and fee before paying. If enrolment is closed, ask about the next batch on WhatsApp."
      },
      {
        "question": "What will I build?",
        "answer": "A product teardown with tested wireframes, a requirements document and launch metrics."
      },
      {
        "question": "Can I request a refund?",
        "answer": "Email support@skylent.live within 24 hours of Session 1 for a full refund."
      }
    ],
    "target_roles": [
      "Associate Product Manager",
      "Product Analyst"
    ],
    "tuition_slot": null
  },
  {
    "slug": "builder-sprint",
    "title": "6-Week Live Builder Sprint",
    "type": "career_track",
    "category": "Project delivery",
    "audience": [
      "College Student",
      "Graduate",
      "Working Pro"
    ],
    "status": "published",
    "is_featured": true,
    "display_order": 20,
    "fee_inr": 4999,
    "duration_label": "6 weeks",
    "next_batch_date": "2027-01-03",
    "seat_limit": 20,
    "checkout_kind": "workshop",
    "checkout_slug": "founding-live-business-deployment",
    "hero_image_url": "/images/full-stack-dev.jpg",
    "short_summary": "Take a project brief from scope to deployment with a mentor and senior engineer review.",
    "key_outcomes": [
      "Write a project plan and agree how to test it.",
      "Address review comments in a new commit.",
      "Deliver a working build with test evidence."
    ],
    "tools_stack": [
      "SkyLab",
      "GitHub",
      "SQL"
    ],
    "curriculum_modules": [
      {
        "title": "Project brief",
        "period": "Weeks 1–2",
        "topics": [
          "Scope and acceptance criteria",
          "Data access and test cases"
        ],
        "deliverable": "Write a project plan and agree how to test it."
      },
      {
        "title": "Build and review",
        "period": "Weeks 3–4",
        "topics": [
          "Build in SkyLab",
          "Submit a pull request for senior review"
        ],
        "deliverable": "Address review comments in a new commit."
      },
      {
        "title": "Ship and document",
        "period": "Weeks 5–6",
        "topics": [
          "Acceptance checks",
          "Deployment and handover"
        ],
        "deliverable": "Deliver a working build with test evidence."
      }
    ],
    "capstone_project": {
      "title": "Project handover",
      "description": "Deliver a working project, a reviewed pull request and a handover guide.",
      "preview_image_url": "/images/full-stack-dev.jpg"
    },
    "faqs": [
      {
        "question": "How do I join?",
        "answer": "Check the published batch and fee before paying. If enrolment is closed, ask about the next batch on WhatsApp."
      },
      {
        "question": "What will I build?",
        "answer": "Deliver a working project, a reviewed pull request and a handover guide."
      },
      {
        "question": "Can I request a refund?",
        "answer": "Email support@skylent.live within 24 hours of Session 1 for a full refund."
      }
    ],
    "target_roles": [],
    "tuition_slot": "builder"
  },
  {
    "slug": "full-career-track",
    "title": "12-Week Full Career Track",
    "type": "career_track",
    "category": "Career preparation",
    "audience": [
      "College Student",
      "Graduate",
      "Working Pro"
    ],
    "status": "published",
    "is_featured": true,
    "display_order": 30,
    "fee_inr": 11999,
    "duration_label": "12 weeks",
    "next_batch_date": null,
    "seat_limit": null,
    "checkout_kind": null,
    "checkout_slug": null,
    "hero_image_url": "/images/genai-workspace.jpg",
    "short_summary": "Build a SkyLab capstone, get senior PR reviews and practise your project walkthrough in three mock interviews.",
    "key_outcomes": [
      "Build the first working version in SkyLab.",
      "Show how review feedback improved the project.",
      "Present your capstone and explain key decisions."
    ],
    "tools_stack": [
      "SkyLab",
      "GitHub",
      "SQL"
    ],
    "curriculum_modules": [
      {
        "title": "Prepare a working brief",
        "period": "Weeks 1–4",
        "topics": [
          "Role selection",
          "Project scope and implementation"
        ],
        "deliverable": "Build the first working version in SkyLab."
      },
      {
        "title": "Review the project",
        "period": "Weeks 5–8",
        "topics": [
          "Senior PR review",
          "Regression tests and documentation"
        ],
        "deliverable": "Show how review feedback improved the project."
      },
      {
        "title": "Interview practice",
        "period": "Weeks 9–12",
        "topics": [
          "Portfolio walkthrough",
          "3 mock interviews"
        ],
        "deliverable": "Present your capstone and explain key decisions."
      }
    ],
    "capstone_project": {
      "title": "Project portfolio",
      "description": "Publish a reviewed capstone, its test evidence and a case study for interviews.",
      "preview_image_url": "/images/genai-workspace.jpg"
    },
    "faqs": [
      {
        "question": "How do I join?",
        "answer": "Check the published batch and fee before paying. If enrolment is closed, ask about the next batch on WhatsApp."
      },
      {
        "question": "What will I build?",
        "answer": "Publish a reviewed capstone, its test evidence and a case study for interviews."
      },
      {
        "question": "Can I request a refund?",
        "answer": "Email support@skylent.live within 24 hours of Session 1 for a full refund."
      }
    ],
    "target_roles": [],
    "tuition_slot": "full"
  },
  {
    "slug": "campus-ai-data-bootcamp",
    "title": "2-Day On-Campus Live AI & Data Bootcamp",
    "type": "campus_bootcamp",
    "category": "Data & AI",
    "audience": [
      "College Student"
    ],
    "status": "published",
    "is_featured": false,
    "display_order": 40,
    "fee_inr": 499,
    "duration_label": "2 days · 12 hours",
    "next_batch_date": "2026-12-26",
    "seat_limit": null,
    "checkout_kind": null,
    "checkout_slug": null,
    "hero_image_url": "/images/campus-innovation-hall.jpg",
    "short_summary": "Clean retail data, build an AI summary and deploy a project for assessment.",
    "key_outcomes": [
      "Reconcile a summary with its source data.",
      "Deploy a project and explain its results."
    ],
    "tools_stack": [
      "SQL",
      "SkyLab",
      "GitHub"
    ],
    "curriculum_modules": [
      {
        "title": "Foundations and live data build",
        "period": "Day 1 · 6 hours",
        "topics": [
          "Morning · 3 hrs — Clean retail data in SkyLab and query sales and returns.",
          "Afternoon · 3 hrs — Build an AI summary and verify it against the SQL results."
        ],
        "deliverable": "Reconcile a summary with its source data."
      },
      {
        "title": "Deployment and assessment",
        "period": "Day 2 · 6 hours",
        "topics": [
          "Morning · 3 hrs — Test the assistant, deploy it and publish the code.",
          "Afternoon · 3 hrs — Present the project and complete a practical assessment."
        ],
        "deliverable": "Deploy a project and explain its results."
      }
    ],
    "capstone_project": {
      "title": "Retail data assistant",
      "description": "Build a working data assistant with reproducible results and a short project presentation.",
      "preview_image_url": "/images/campus-innovation-hall.jpg"
    },
    "faqs": [
      {
        "question": "How do I join?",
        "answer": "Register with your campus coordinator once the visit is confirmed."
      },
      {
        "question": "What will I build?",
        "answer": "Build a working data assistant with reproducible results and a short project presentation."
      },
      {
        "question": "Can I request a refund?",
        "answer": "Email support@skylent.live within 24 hours of Session 1 for a full refund."
      }
    ],
    "target_roles": [],
    "tuition_slot": "campus"
  }
]
$launch$::jsonb);
