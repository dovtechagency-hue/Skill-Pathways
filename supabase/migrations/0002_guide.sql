-- The Guide: chapters you can write and edit from the admin page.
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- It also adds a first DRAFT of six chapters. They stay hidden from participants
-- until you switch each one to Published in the admin Guide editor.

create table public.guide_chapters (
  id uuid primary key default gen_random_uuid(),
  position int not null default 0,
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  title text not null default '' check (char_length(title) <= 200),
  summary text not null default '' check (char_length(summary) <= 500),
  body text not null default '' check (char_length(body) <= 60000),
  published boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.guide_chapters
  for each row execute function public.set_updated_at();

alter table public.guide_chapters enable row level security;

revoke all on public.guide_chapters from anon, authenticated;
grant select, insert, update, delete on public.guide_chapters to authenticated;
grant all on public.guide_chapters to service_role;

-- Everyone signed in can read published chapters. Only the administrator sees drafts.
create policy guide_read on public.guide_chapters for select to authenticated
  using (published or public.is_admin());
-- Only the administrator can add, change or delete chapters.
create policy guide_insert on public.guide_chapters for insert to authenticated
  with check (public.is_admin());
create policy guide_update on public.guide_chapters for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy guide_delete on public.guide_chapters for delete to authenticated
  using (public.is_admin());

-- First draft chapters (hidden until you publish them)
insert into public.guide_chapters (position, slug, title, summary, body, published) values
  (0, $g$why-work-is-changing$g$, $g$Why work is changing$g$, $g$What employers expect, and why it matters to you.$g$, $g$## What a big survey of employers says

The World Economic Forum regularly asks employers around the world what they expect from work over the next five years. The latest edition draws on more than 1,500 employers in 55 economies, together employing over 24 million people.

Their expectation: about 217 million jobs will be created and 128 million will be displaced. That leaves a net gain of about 89 million, roughly 6% of today's jobs. But the headline hides a lot of movement. Roles are changing hands, not just growing.

## Where jobs grow and where they shrink

Employers expect fast growth in technology and energy roles, such as AI and machine learning specialists, security specialists and solar energy engineers. The biggest gains in raw numbers are in the physical and care economy, led by agricultural work, construction, nursing and food service.

The roles expected to shrink most are clerical ones, such as cashiers, stock clerks and administrative assistants. Some digital and creative work is on the list too, including web developers and software testers.

AI is named as the single biggest driver of both new jobs and lost jobs.

## Why this matters to you

The real question is not whether there will be work. It is whether you will be ready for the work that is changing.

You are also part of a young generation. Africa's median age is about 19, and about 28% of all people under 25 live in Africa. A large part of the next chapter of work will be built by people your age.

## Sources

World Economic Forum, The Future of Jobs Report 2027: https://www.weforum.org/publications/the-future-of-jobs-report-2027

Pew Research Center, 5 facts about Africa's population growth: https://www.pewresearch.org/short-reads/2026/05/19/5-facts-about-africas-population-growth/$g$, false),
  (1, $g$the-skills-that-last$g$, $g$The skills that last$g$, $g$What stays valuable while tools keep changing.$g$, $g$## The skills are moving

Employers expect about 40% of workers' core skills to change within five years. That number has held steady across two editions of the same survey, so this is not a short wave. It is the new normal.

## Technology skills and human skills, side by side

AI literacy now tops employers' list of core skills, followed by using AI, automation and data. But seven of the ten leading core skills are not technical. They include resilience, analytical thinking, creativity, collaboration, curiosity and leadership.

Here is the part worth remembering: the skills employers rely on most are also among the hardest for them to hire.

## What helps people move between jobs

The same report looks at people in roles that are shrinking. It finds that curiosity and lifelong learning, creative thinking and analytical thinking do the most to close the gap to growing roles. It also finds that more than half of growing roles combine three or more broad skill groups, compared with 14% of declining roles. The work is asking for people who can do more than one thing well.

## Proof beats paper

Only 23% of employers now say they use university degrees to assess skills, about half the share from a few years earlier, while apprenticeships are returning as a source of talent. Being able to show what you can do matters more and more.

## What to do with this

- Choose one technical skill and one human skill to grow.
- Practise both on a real project, not only in a course.
- Keep the evidence: what you built, what you learned, who it helped.

## Sources

World Economic Forum, The Future of Jobs Report 2027: https://www.weforum.org/publications/the-future-of-jobs-report-2027$g$, false),
  (2, $g$why-your-inner-world-matters$g$, $g$Why your inner world matters$g$, $g$Who you are shapes what you build.$g$, $g$## The tools change. You carry what stays.

Look again at the human skills on employers' list: resilience, curiosity, analytical thinking, creativity, leadership. You cannot install any of them. They grow from what goes on inside a person: how you handle setbacks, what you believe about yourself, what you value, and how clearly you think when things are hard.

That is the idea behind The Inner World Project: building an inner world strong enough to create an outer world worth living in. This is a point of view, not a research finding, and it is the reason this plan begins with reflection before goals.

## A reason to protect your own thinking

The same survey found that more than half of employers see a risk of skills wearing away as AI takes over more tasks, yet only 29% are actively doing something about it. As tools do more of the work, the ability to judge, decide and think for yourself is the part that stays yours.

## Three questions to sit with

- What do I value enough to stand on when things get uncertain?
- What belief about myself is helping me, and what belief is holding me back?
- Who am I becoming through the way I spend my days?

Your answers in Part 2 of your plan are a starting point for these questions.

## Sources

World Economic Forum, The Future of Jobs Report 2027: https://www.weforum.org/publications/the-future-of-jobs-report-2027$g$, false),
  (3, $g$from-knowing-to-building$g$, $g$From knowing to building$g$, $g$Simple habits that turn plans into action.$g$, $g$## Wanting is not the same as doing

Most of us know what we want to do and still do not do it. Research on intentions and action keeps finding the same gap: even strong intentions often fail to become behaviour.

## A simple tool: if-then plans

Psychologists call it an implementation intention. You decide in advance when and where you will act. For example: "If it is 7pm on a weekday, then I will work on my first step for 30 minutes."

A major review that pulled together 94 independent tests found that people who made if-then plans reached their goals more often, with a medium to large average effect. Averages hide individual results, so treat it as a strong tool, not a guarantee.

## Use it on your plan

Go back to the first steps you wrote for each goal and project. For each one, finish this sentence: "If ___, then I will ___." Choose a moment that already happens in your day, so you are not relying on motivation.

## Plan for the hard days

Add one more: "If I feel like skipping, then I will ___." Deciding this while you feel calm makes it easier on the day.

## Sources

Gollwitzer and Sheeran, Implementation intentions and goal achievement: A meta-analysis of effects and processes, Advances in Experimental Social Psychology: https://doi.org/10.1016/S0065-2601(06)38002-1$g$, false),
  (4, $g$becoming-a-world-builder$g$, $g$Becoming a World Builder$g$, $g$Choosing who you are becoming.$g$, $g$## Building starts with who you are becoming

A World Builder is someone who understands that they have a part to play in shaping their own life and the world around them. They want to grow, become more self-aware, pursue meaningful ideas, build things and create positive change.

They ask two questions together: what do I want to achieve, and who am I becoming while I do it?

## Three habits to practise

- Reflect honestly. Look at what really happened, not what you wish had happened.
- Choose deliberately. Pick fewer things, do them well, and say no to the rest.
- Share your work with someone who will tell you the truth.

## The world is asking for builders

Growing roles ask for a wider range of skills than shrinking ones. Employers also say early-career talent is the group they see as increasingly important to their plans, cited by 49% of them. If you are early in your journey, that is an opening, not a disadvantage.

## Sources

World Economic Forum, The Future of Jobs Report 2027: https://www.weforum.org/publications/the-future-of-jobs-report-2027$g$, false),
  (5, $g$using-your-plan$g$, $g$How to use your plan$g$, $g$Making the next year count.$g$, $g$## Your plan is a tool, not a trophy

Download your PDF and read it slowly. It holds what you noticed about your year, who you want to become, your goals, your projects and your first steps.

## A simple rhythm

1. Pick the one first step you can take this week.
2. Write the if-then plan for it.
3. Tell the person you named in Commitments what you are doing.
4. Check in with yourself regularly, and adjust your plan when life changes.
5. When you drift, come back to your values, not to guilt.

## Bring your questions

If you get stuck, bring it to TVO. Your plan is meant to start conversations, not end them.$g$, false)
on conflict (slug) do nothing;
