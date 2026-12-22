export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type DbUserRole = 'student' | 'company';
export type DbLanguage = 'ja' | 'vi';
export type DbPortfolioVisibility = 'private' | 'companies' | 'public';
export type DbDurationPreference = '' | '1-2months' | '3months' | '6months+' | 'flexible';
export type DbInternshipDuration = '1-2months' | '3months' | '6months+' | 'flexible';
export type DbWorkMode = 'online' | 'offline' | 'hybrid';
export type DbExperienceRequirement = 'none' | 'coursework' | 'project' | 'prior_intern';
export type DbInternshipStatus = 'draft' | 'published' | 'closed';
export type DbSkillImportance = 'required' | 'preferred';
export type DbAchievementCategory = 'award' | 'certification' | 'hackathon' | 'coursework' | 'activity';
export type DbApplicationStatus = 'submitted' | 'reviewing' | 'interview' | 'accepted' | 'rejected' | 'withdrawn';
export type DbScoutStatus = 'pending' | 'accepted' | 'declined';
export type DbTaskStatus = 'waiting' | 'submitted';
export type DbNotificationKind = 'message' | 'scout' | 'application' | 'application_status' | 'task';
/** 20261222000100: pay of a listing (F2 ③) and the student's desired pay (F1 ③). */
export type DbSalaryType = 'undisclosed' | 'unpaid' | 'hourly' | 'daily' | 'monthly' | 'fixed';
export type DbSalaryUnit = 'hourly' | 'daily' | 'monthly';
export type DbCurrency = 'VND' | 'JPY';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: DbUserRole;
          display_name: string;
          preferred_language: DbLanguage;
          onboarding_completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role: DbUserRole;
          display_name: string;
          preferred_language?: DbLanguage;
          onboarding_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string;
          preferred_language?: DbLanguage;
          onboarding_completed?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      skills: {
        Row: {
          id: string;
          slug: string;
          category: string;
          label_ja: string;
          label_vi: string;
          aliases: string[];
          created_at: string;
        };
        Insert: {
          id: string;
          slug: string;
          category: string;
          label_ja: string;
          label_vi: string;
          aliases?: string[];
          created_at?: string;
        };
        Update: {
          slug?: string;
          category?: string;
          label_ja?: string;
          label_vi?: string;
          aliases?: string[];
        };
        Relationships: [];
      };
      student_profiles: {
        Row: {
          user_id: string;
          full_name: string;
          avatar_url: string;
          university: string;
          major: string;
          academic_year: string;
          career_goal: string;
          bio: string;
          desired_roles: string[];
          desired_industries: string[];
          preferred_locations: string[];
          preferred_work_modes: DbWorkMode[];
          available_from: string | null;
          duration_preference: DbDurationPreference;
          weekly_hours: number | null;
          schedule_notes: string;
          portfolio_visibility: DbPortfolioVisibility;
          template_used: string;
          created_at: string;
          updated_at: string;
          desired_salary_min: number | null;
          desired_salary_unit: DbSalaryUnit;
          desired_salary_currency: DbCurrency;
        };
        Insert: {
          user_id: string;
          full_name: string;
          avatar_url?: string;
          university?: string;
          major?: string;
          academic_year?: string;
          career_goal?: string;
          bio?: string;
          desired_roles?: string[];
          desired_industries?: string[];
          preferred_locations?: string[];
          preferred_work_modes?: DbWorkMode[];
          available_from?: string | null;
          duration_preference?: DbDurationPreference;
          weekly_hours?: number | null;
          schedule_notes?: string;
          portfolio_visibility?: DbPortfolioVisibility;
          template_used?: string;
          created_at?: string;
          updated_at?: string;
          desired_salary_min?: number | null;
          desired_salary_unit?: DbSalaryUnit;
          desired_salary_currency?: DbCurrency;
        };
        Update: {
          full_name?: string;
          avatar_url?: string;
          university?: string;
          major?: string;
          academic_year?: string;
          career_goal?: string;
          bio?: string;
          desired_roles?: string[];
          desired_industries?: string[];
          preferred_locations?: string[];
          preferred_work_modes?: DbWorkMode[];
          available_from?: string | null;
          duration_preference?: DbDurationPreference;
          weekly_hours?: number | null;
          schedule_notes?: string;
          portfolio_visibility?: DbPortfolioVisibility;
          template_used?: string;
          updated_at?: string;
          desired_salary_min?: number | null;
          desired_salary_unit?: DbSalaryUnit;
          desired_salary_currency?: DbCurrency;
        };
        Relationships: [];
      };
      student_skills: {
        Row: {
          id: string;
          student_id: string;
          skill_id: string;
          self_level: number;
          practice_months: number;
          note: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          skill_id: string;
          self_level?: number;
          practice_months?: number;
          note?: string;
          created_at?: string;
        };
        Update: {
          self_level?: number;
          practice_months?: number;
          note?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          student_id: string;
          title: string;
          summary: string;
          description: string;
          role: string;
          team_size: number;
          period_label: string;
          personal_contribution: string;
          impact_or_outcome: string;
          technologies: string;
          github_url: string;
          demo_url: string;
          video_url: string;
          cover_image_url: string;
          gallery_urls: string[];
          is_featured: boolean;
          created_at: string;
          updated_at: string;
          attachments: Json;
        };
        Insert: {
          id?: string;
          student_id: string;
          title: string;
          summary?: string;
          description: string;
          role: string;
          team_size?: number;
          period_label?: string;
          personal_contribution?: string;
          impact_or_outcome?: string;
          technologies?: string;
          github_url?: string;
          demo_url?: string;
          video_url?: string;
          cover_image_url?: string;
          gallery_urls?: string[];
          is_featured?: boolean;
          created_at?: string;
          updated_at?: string;
          attachments?: Json;
        };
        Update: {
          title?: string;
          summary?: string;
          description?: string;
          role?: string;
          team_size?: number;
          period_label?: string;
          personal_contribution?: string;
          impact_or_outcome?: string;
          technologies?: string;
          github_url?: string;
          demo_url?: string;
          video_url?: string;
          cover_image_url?: string;
          gallery_urls?: string[];
          is_featured?: boolean;
          updated_at?: string;
          attachments?: Json;
        };
        Relationships: [];
      };
      project_skills: {
        Row: {
          project_id: string;
          skill_id: string;
          evidence_note: string;
        };
        Insert: {
          project_id: string;
          skill_id: string;
          evidence_note?: string;
        };
        Update: {
          evidence_note?: string;
        };
        Relationships: [];
      };
      achievements: {
        Row: {
          id: string;
          student_id: string;
          title: string;
          category: DbAchievementCategory;
          issuer: string;
          achieved_at: string;
          description: string;
          evidence_url: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          title: string;
          category?: DbAchievementCategory;
          issuer?: string;
          achieved_at?: string;
          description?: string;
          evidence_url?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          category?: DbAchievementCategory;
          issuer?: string;
          achieved_at?: string;
          description?: string;
          evidence_url?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      achievement_skills: {
        Row: {
          achievement_id: string;
          skill_id: string;
        };
        Insert: {
          achievement_id: string;
          skill_id: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      companies: {
        Row: {
          id: string;
          name: string;
          logo_url: string;
          industry: string;
          size_band: string;
          location: string;
          address: string;
          website_url: string;
          description: string;
          work_environment: string;
          culture_tags: string[];
          created_at: string;
          updated_at: string;
          products: string;
          business_content: string;
          mentor_system: string;
          selection_steps: string[];
          contact_method: string;
        };
        Insert: {
          id?: string;
          name: string;
          logo_url?: string;
          industry?: string;
          size_band?: string;
          location?: string;
          address?: string;
          website_url?: string;
          description?: string;
          work_environment?: string;
          culture_tags?: string[];
          created_at?: string;
          updated_at?: string;
          products?: string;
          business_content?: string;
          mentor_system?: string;
          selection_steps?: string[];
          contact_method?: string;
        };
        Update: {
          name?: string;
          logo_url?: string;
          industry?: string;
          size_band?: string;
          location?: string;
          address?: string;
          website_url?: string;
          description?: string;
          work_environment?: string;
          culture_tags?: string[];
          updated_at?: string;
          products?: string;
          business_content?: string;
          mentor_system?: string;
          selection_steps?: string[];
          contact_method?: string;
        };
        Relationships: [];
      };
      company_contacts: {
        Row: {
          company_id: string;
          contact_person: string;
          contact_email: string;
          updated_at: string;
        };
        Insert: {
          company_id: string;
          contact_person?: string;
          contact_email?: string;
          updated_at?: string;
        };
        Update: {
          contact_person?: string;
          contact_email?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      company_members: {
        Row: {
          company_id: string;
          user_id: string;
          member_role: 'owner' | 'member';
          created_at: string;
        };
        Insert: {
          company_id: string;
          user_id: string;
          member_role: 'owner' | 'member';
          created_at?: string;
        };
        Update: {
          member_role?: 'owner' | 'member';
        };
        Relationships: [];
      };
      internships: {
        Row: {
          id: string;
          company_id: string;
          title: string;
          industry: string;
          description: string;
          responsibilities: string;
          evaluation_criteria: string;
          experience_requirement: DbExperienceRequirement;
          work_mode: DbWorkMode;
          location: string;
          duration: DbInternshipDuration;
          weekly_hours_min: number | null;
          weekly_hours_max: number | null;
          schedule_notes: string;
          benefits: string;
          allowance_info: string;
          application_deadline: string | null;
          presentation_date: string | null;
          presentation_location: string;
          status: DbInternshipStatus;
          created_at: string;
          updated_at: string;
          salary_type: DbSalaryType;
          salary_min: number | null;
          salary_max: number | null;
          salary_currency: DbCurrency;
        };
        Insert: {
          id?: string;
          company_id: string;
          title: string;
          industry?: string;
          description: string;
          responsibilities?: string;
          evaluation_criteria?: string;
          experience_requirement?: DbExperienceRequirement;
          work_mode?: DbWorkMode;
          location?: string;
          duration?: DbInternshipDuration;
          weekly_hours_min?: number | null;
          weekly_hours_max?: number | null;
          schedule_notes?: string;
          benefits?: string;
          allowance_info?: string;
          application_deadline?: string | null;
          presentation_date?: string | null;
          presentation_location?: string;
          status?: DbInternshipStatus;
          created_at?: string;
          updated_at?: string;
          salary_type?: DbSalaryType;
          salary_min?: number | null;
          salary_max?: number | null;
          salary_currency?: DbCurrency;
        };
        Update: {
          title?: string;
          industry?: string;
          description?: string;
          responsibilities?: string;
          evaluation_criteria?: string;
          experience_requirement?: DbExperienceRequirement;
          work_mode?: DbWorkMode;
          location?: string;
          duration?: DbInternshipDuration;
          weekly_hours_min?: number | null;
          weekly_hours_max?: number | null;
          schedule_notes?: string;
          benefits?: string;
          allowance_info?: string;
          application_deadline?: string | null;
          presentation_date?: string | null;
          presentation_location?: string;
          status?: DbInternshipStatus;
          updated_at?: string;
          salary_type?: DbSalaryType;
          salary_min?: number | null;
          salary_max?: number | null;
          salary_currency?: DbCurrency;
        };
        Relationships: [];
      };
      internship_skills: {
        Row: {
          internship_id: string;
          skill_id: string;
          importance: DbSkillImportance;
          min_level: number;
        };
        Insert: {
          internship_id: string;
          skill_id: string;
          importance: DbSkillImportance;
          min_level?: number;
        };
        Update: {
          importance?: DbSkillImportance;
          min_level?: number;
        };
        Relationships: [];
      };
      saved_internships: {
        Row: {
          student_id: string;
          internship_id: string;
          created_at: string;
        };
        Insert: {
          student_id: string;
          internship_id: string;
          created_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      applications: {
        Row: {
          id: string;
          student_id: string;
          internship_id: string;
          company_id: string;
          selected_project_ids: string[];
          cover_message: string;
          status: DbApplicationStatus;
          interview_at: string | null;
          interview_location: string;
          next_step_note: string;
          company_feedback: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          internship_id: string;
          company_id: string;
          selected_project_ids?: string[];
          cover_message: string;
          status?: DbApplicationStatus;
          interview_at?: string | null;
          interview_location?: string;
          next_step_note?: string;
          company_feedback?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: DbApplicationStatus;
          interview_at?: string | null;
          interview_location?: string;
          next_step_note?: string;
          company_feedback?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      scouts: {
        Row: {
          id: string;
          company_id: string;
          student_id: string;
          internship_id: string;
          selection_reason: string;
          message: string;
          status: DbScoutStatus;
          created_at: string;
          updated_at: string;
          response_message: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          student_id: string;
          internship_id: string;
          selection_reason?: string;
          message: string;
          status?: DbScoutStatus;
          created_at?: string;
          updated_at?: string;
          response_message?: string;
        };
        Update: {
          status?: DbScoutStatus;
          updated_at?: string;
          response_message?: string;
        };
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          student_id: string;
          company_id: string;
          /** Listing the conversation is about (Task 14 ②); null only for legacy rows. */
          internship_id: string | null;
          application_id: string | null;
          scout_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          company_id: string;
          /** Required by the insert trigger for new conversations. */
          internship_id: string;
          application_id?: string | null;
          scout_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        /** Clients have no UPDATE privilege on conversations (hardening migration). */
        Update: Record<string, never>;
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_user_id: string;
          sender_role: DbUserRole;
          body: string;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_user_id: string;
          sender_role: DbUserRole;
          body: string;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          read_at?: string | null;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          recipient_user_id: string;
          kind: DbNotificationKind;
          title_key: string;
          params: Json;
          link_path: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          recipient_user_id: string;
          kind: DbNotificationKind;
          title_key: string;
          params?: Json;
          link_path?: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          is_read?: boolean;
        };
        Relationships: [];
      };
      practical_tasks: {
        Row: {
          id: string;
          company_id: string;
          student_id: string;
          internship_id: string;
          title: string;
          description: string;
          resource_url: string;
          submission: string;
          status: DbTaskStatus;
          feedback: string;
          created_at: string;
          submitted_at: string | null;
          due_at: string | null;
          evaluation_criteria: string;
          submission_url: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          student_id: string;
          internship_id: string;
          title: string;
          description: string;
          resource_url?: string;
          submission?: string;
          status?: DbTaskStatus;
          feedback?: string;
          created_at?: string;
          submitted_at?: string | null;
          due_at?: string | null;
          evaluation_criteria?: string;
          submission_url?: string;
        };
        Update: {
          submission?: string;
          status?: DbTaskStatus;
          feedback?: string;
          submitted_at?: string | null;
          title?: string;
          description?: string;
          resource_url?: string;
          due_at?: string | null;
          evaluation_criteria?: string;
          submission_url?: string;
        };
        Relationships: [];
      };
      evaluations: {
        Row: {
          id: string;
          company_id: string;
          student_id: string;
          internship_id: string;
          practical_skill: number;
          problem_solving: number;
          learning_drive: number;
          communication: number;
          comment: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          student_id: string;
          internship_id: string;
          practical_skill: number;
          problem_solving: number;
          learning_drive: number;
          communication: number;
          comment?: string;
          updated_at?: string;
        };
        Update: {
          practical_skill?: number;
          problem_solving?: number;
          learning_drive?: number;
          communication?: number;
          comment?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      register_account_profile: {
        Args: {
          p_role: DbUserRole;
          p_display_name: string;
          p_language?: DbLanguage;
          p_company_name?: string | null;
        };
        Returns: Json;
      };
      mark_conversation_read: {
        Args: {p_conversation_id: string};
        Returns: undefined;
      };
      /** p_skills: Array<{skill_id: string; self_level: number; practice_months: number; note: string}> */
      replace_student_skills: {
        Args: {p_skills: Json};
        Returns: undefined;
      };
      /** p_skills: Array<{skill_id: string; importance: DbSkillImportance; min_level: number}> */
      replace_internship_skills: {
        Args: {p_internship_id: string; p_skills: Json};
        Returns: undefined;
      };
      replace_project_skills: {
        Args: {p_project_id: string; p_skill_ids: string[]};
        Returns: undefined;
      };
      replace_achievement_skills: {
        Args: {p_achievement_id: string; p_skill_ids: string[]};
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
  };
}
