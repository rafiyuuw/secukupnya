-- ============================================================================
-- Migration 004: AI Agent Tables
-- Secukupnya MVP Schema
-- Tables: agent_plans, agent_actions
-- Rule: AI Agent MUST NOT mutate stock or transactions without user approval.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- J. agent_plans
-- Stores production and shopping plans proposed by the AI Agent
-- ----------------------------------------------------------------------------
CREATE TABLE public.agent_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  plan_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending_approval', 'approved', 'rejected', 'completed')),
  reasoning TEXT,
  production_plan JSONB NOT NULL DEFAULT '[]'::jsonb,
  shopping_plan JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_agent_plans_business_id ON public.agent_plans(business_id);
CREATE INDEX idx_agent_plans_business_date ON public.agent_plans(business_id, plan_date DESC);
CREATE INDEX idx_agent_plans_business_status ON public.agent_plans(business_id, status);

CREATE TRIGGER trg_agent_plans_updated_at
  BEFORE UPDATE ON public.agent_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- K. agent_actions
-- Audit log & approval queue for actions proposed/executed by the AI Agent
-- ----------------------------------------------------------------------------
CREATE TABLE public.agent_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  agent_plan_id UUID REFERENCES public.agent_plans(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'executed', 'failed')),
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_agent_actions_business_id ON public.agent_actions(business_id);
CREATE INDEX idx_agent_actions_plan_id ON public.agent_actions(agent_plan_id);
CREATE INDEX idx_agent_actions_business_status ON public.agent_actions(business_id, status);
