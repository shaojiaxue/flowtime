import { getDb } from "../api/queries/connection";
import { users, schedules, energyProfiles, aiConversations, pageViews, featureUsage } from "./schema";
import { eq } from "drizzle-orm";

const db = getDb();

// ─── Admin credentials ──────────────────────────────────────────
const ADMIN_EMAIL = "admin@flowtime.app";

// ─── Helper: get future date ────────────────────────────────────
function futureDate(daysAhead: number, hour: number, minute: number = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  return d;
}

// ─── Helper: random integer ─────────────────────────────────────
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ─── Helper: pick random item ───────────────────────────────────
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function seedMock() {
  console.log("=== FlowTime Mock Data Seeder ===\n");

  // ─── 1. Find admin user ─────────────────────────────────────
  const [admin] = await db.select().from(users).where(eq(users.email, ADMIN_EMAIL));
  if (!admin) {
    console.error("Admin user not found! Please register admin@flowtime.app first.");
    process.exit(1);
  }
  const userId = admin.id;
  console.log(`Found admin user: ID=${userId}, email=${admin.email}`);

  // ─── 2. Clear existing data for this user ────────────────────
  console.log("Clearing existing mock data...");
  await db.delete(schedules).where(eq(schedules.userId, userId));
  await db.delete(energyProfiles).where(eq(energyProfiles.userId, userId));
  await db.delete(aiConversations).where(eq(aiConversations.userId, userId));
  await db.delete(pageViews).where(eq(pageViews.userId, userId));
  await db.delete(featureUsage).where(eq(featureUsage.userId, userId));

  // ─── 3. Seed Energy Profile ──────────────────────────────────
  console.log("Creating energy profile...");
  const morningCurve = "4,3,3,3,3,4,6,8,9,9,8,7,6,6,5,5,4,4,3,3,3,3,3,3";
  await db.insert(energyProfiles).values({
    userId,
    chronotype: "morning",
    energyCurve: morningCurve,
    autoDetected: true,
  });

  // ─── 4. Seed Schedules (14 days, realistic daily schedule) ───
  console.log("Creating 14 days of schedules...");

  const deepWorkTasks = [
    { title: "架构设计评审", desc: "审核新模块的技术方案，评估可行性" },
    { title: "核心算法优化", desc: "优化推荐算法的时间复杂度" },
    { title: "代码重构 - 用户模块", desc: "将用户模块迁移到新的架构模式" },
    { title: "API 接口文档编写", desc: "为新版API编写完整的接口文档" },
    { title: "性能调优", desc: "分析系统瓶颈，优化数据库查询" },
    { title: "安全审计", desc: "检查系统安全漏洞，修复潜在风险" },
    { title: "前端组件库升级", desc: "将旧版组件库升级到最新版本" },
    { title: "数据迁移脚本编写", desc: "编写数据迁移脚本，确保数据完整性" },
    { title: "微服务拆分方案", desc: "制定单体应用到微服务的拆分计划" },
    { title: "CI/CD 流水线优化", desc: "优化构建和部署流程，缩短发布周期" },
    { title: "缓存策略设计", desc: "设计多级缓存方案，提升系统响应速度" },
    { title: "日志系统重构", desc: "统一日志格式，接入日志分析平台" },
    { title: "支付模块开发", desc: "集成第三方支付，实现订单处理流程" },
    { title: "监控告警配置", desc: "配置系统监控指标，设置告警阈值" },
  ];

  const meetingTasks = [
    { title: "晨会 - 团队同步", desc: "每日站会，同步进度和阻塞问题" },
    { title: "产品需求评审", desc: "评审新版本功能需求，评估开发周期" },
    { title: "技术方案讨论", desc: "讨论技术选型，确定实现方案" },
    { title: "周会 - 迭代回顾", desc: "回顾本周工作，规划下周任务" },
    { title: "跨部门协作会", desc: "与运营团队对齐活动方案" },
    { title: "1:1 面谈", desc: "与直属leader沟通个人发展" },
    { title: "客户方案演示", desc: "向客户展示产品新功能" },
  ];

  const recoveryTasks = [
    { title: "午休冥想", desc: "15分钟正念冥想，恢复精力" },
    { title: "散步休息", desc: "户外散步20分钟，放松身心" },
    { title: "茶歇", desc: "喝杯咖啡，和同事闲聊" },
    { title: "午间小憩", desc: "20分钟午休，补充能量" },
    { title: "拉伸运动", desc: "办公室拉伸，缓解久坐疲劳" },
  ];

  const socialTasks = [
    { title: "团队午餐", desc: "和小组成员一起吃午餐" },
    { title: "生日庆祝", desc: "参加同事的birthday celebration" },
    { title: "知识分享会", desc: "内部分享前端性能优化经验" },
    { title: "新人欢迎", desc: "欢迎新同事加入团队" },
  ];

  const exerciseTasks = [
    { title: "晨跑 5km", desc: "早晨跑步，保持体能" },
    { title: "健身房训练", desc: "力量训练 + 有氧运动" },
    { title: "瑜伽课", desc: "下班后瑜伽放松" },
    { title: "游泳", desc: "蛙泳 1000米" },
    { title: "骑行通勤", desc: "骑车上下班，绿色出行" },
  ];

  const otherTasks = [
    { title: "阅读技术博客", desc: "学习行业前沿技术动态" },
    { title: "整理工作笔记", desc: "整理本周学习笔记和心得" },
    { title: "邮件处理", desc: "处理积压邮件，回复重要事项" },
    { title: "环境配置", desc: "配置新开发环境，安装依赖" },
  ];

  const scheduleTemplates: Array<{
    type: "deepWork" | "meeting" | "recovery" | "social" | "exercise" | "other";
    hour: number;
    duration: number;
    energy: number;
    breathGap: boolean;
    pool: typeof deepWorkTasks;
  }> = [
    // Morning routine
    { type: "exercise", hour: 7, duration: 1, energy: 8, breathGap: false, pool: exerciseTasks },
    { type: "recovery", hour: 8, duration: 0.5, energy: 7, breathGap: true, pool: recoveryTasks },
    { type: "deepWork", hour: 9, duration: 2, energy: 9, breathGap: true, pool: deepWorkTasks },
    { type: "recovery", hour: 11, duration: 0.25, energy: 6, breathGap: true, pool: recoveryTasks },
    { type: "meeting", hour: 11.5, duration: 1, energy: 7, breathGap: true, pool: meetingTasks },
    // Lunch
    { type: "social", hour: 12.5, duration: 1, energy: 6, breathGap: false, pool: socialTasks },
    { type: "recovery", hour: 13.5, duration: 0.5, energy: 5, breathGap: true, pool: recoveryTasks },
    // Afternoon
    { type: "deepWork", hour: 14, duration: 2, energy: 7, breathGap: true, pool: deepWorkTasks },
    { type: "meeting", hour: 16, duration: 1, energy: 6, breathGap: true, pool: meetingTasks },
    { type: "other", hour: 17, duration: 0.5, energy: 5, breathGap: false, pool: otherTasks },
    { type: "recovery", hour: 17.5, duration: 0.5, energy: 4, breathGap: true, pool: recoveryTasks },
    // Evening (optional, not every day)
    { type: "deepWork", hour: 20, duration: 1.5, energy: 5, breathGap: true, pool: deepWorkTasks },
    { type: "other", hour: 22, duration: 0.5, energy: 3, breathGap: false, pool: otherTasks },
  ];

  let scheduleCount = 0;
  for (let day = 0; day < 14; day++) {
    const isWeekend = (futureDate(day, 0).getDay() + 6) % 7 >= 5; // Sat=5, Sun=6
    
    // Weekend: fewer meetings, more exercise/social/deepWork
    const dayTemplates = scheduleTemplates.filter((t) => {
      if (isWeekend && t.type === "meeting") return Math.random() > 0.7; // 30% meetings on weekend
      if (isWeekend && t.hour >= 17.5) return false; // No evening work on weekends
      if (isWeekend && t.type === "exercise" && t.hour === 7) return true; // Keep morning exercise
      if (!isWeekend && t.hour >= 20) return Math.random() > 0.5; // 50% evening work on weekdays
      return true;
    });

    for (const tmpl of dayTemplates) {
      const task = pick(tmpl.pool);
      const startTime = futureDate(day, Math.floor(tmpl.hour), (tmpl.hour % 1) * 60);
      const endTime = new Date(startTime.getTime() + tmpl.duration * 60 * 60 * 1000);

      await db.insert(schedules).values({
        userId,
        title: task.title,
        description: task.desc,
        startTime,
        endTime,
        type: tmpl.type,
        energyLevel: tmpl.energy,
        hasBreathGap: tmpl.breathGap,
        location: pick(["办公室", "线上会议", "健身房", "家中", "咖啡厅", "户外"]),
        participants: tmpl.type === "meeting" || tmpl.type === "social"
          ? pick(["产品团队", "前端小组", "全团队", "客户方", "直属leader"])
          : null,
        status: day < 2 ? (Math.random() > 0.3 ? "completed" : "scheduled") : "scheduled",
      });
      scheduleCount++;
    }
  }
  console.log(`  Created ${scheduleCount} schedules`);

  // ─── 5. Seed AI Conversations ─────────────────────────────────
  console.log("Creating AI conversation history...");
  const chatTopics = [
    ["帮我安排明天的时间", "我来帮您查看明天的时间安排。根据您的能量曲线，上午9-11点是您的高效时段，建议安排深度工作。下午2-4点可以安排会议或协作任务。"],
    ["我下周有什么重要的会议", "根据您的日程，下周有3个重要会议：周一的产品需求评审、周三的客户方案演示，以及周五的迭代回顾会。建议提前准备相关资料。"],
    ["分析一下我这周的能量分布", "根据您的日程分析，本周深度工作占比42%，会议占比28%。您的能量高峰在上午9-11点，建议将更多深度工作安排在此时段。周三下午能量偏低，可以安排恢复活动。"],
    ["帮我优化下周的日程安排", "建议调整：1）将周二下午的深度工作移到上午；2）周三减少会议数量，增加休息时间；3）周四可以安排团队午餐增进协作。"],
    ["最近总是下午犯困怎么办", "建议您：1）午饭后做10分钟冥想或散步；2）下午2-3点安排轻度任务；3）保持充足睡眠；4）适当减少咖啡因摄入，避免午后血糖波动。"],
    ["如何平衡深度工作和会议", "建议采用'时间块'策略：将上午划分为深度工作时间块（2小时），下午划分为协作时间块（会议+沟通）。在两个时间块之间留出15分钟的缓冲时间用于状态切换。"],
    ["推荐一些时间管理的技巧", "1）番茄工作法：25分钟专注+5分钟休息；2）两分钟规则：能在2分钟内完成的事立即做；3）每日三件最重要的事：每天早上确定3个优先级最高的任务。"],
    ["我该如何提高工作效率", "根据您的数据分析：1）您的高效时段是上午9-11点，应将最重要的任务放在此时；2）减少上午的会议数量；3）使用呼吸间隙（breath gap）在不同任务间切换，帮助大脑恢复。"],
    ["帮我生成下周的周报", "本周总结：深度工作18.5小时，会议6小时，恢复时间4.5小时。完成核心算法优化、API文档编写等任务。建议下周关注：性能调优和前端组件库升级。"],
    ["设置一个提醒", "已帮您记录。建议在日程开始前5分钟设置提醒，以便有足够的时间做上下文切换。您可以在设置中调整提醒时间。"],
    ["今天完成了架构设计评审", "太好了！这是本周的一个重要里程碑。根据您的能量曲线，建议在完成高强度任务后安排一个呼吸间隙，让大脑从深度思考模式切换到放松状态。"],
    ["帮我规划一下项目的里程碑", "建议的里程碑规划：第1周-需求评审和技术方案确定；第2-3周-核心功能开发；第4周-测试和优化；第5周-上线部署。每个阶段之间留出缓冲时间。"],
  ];

  for (const [userMsg, assistantMsg] of chatTopics) {
    const baseTime = new Date();
    baseTime.setDate(baseTime.getDate() - randInt(0, 10));
    baseTime.setHours(randInt(9, 18), randInt(0, 59), 0, 0);

    await db.insert(aiConversations).values({
      userId,
      role: "user",
      content: userMsg,
      createdAt: baseTime,
    });

    const replyTime = new Date(baseTime.getTime() + randInt(30, 120) * 1000);
    await db.insert(aiConversations).values({
      userId,
      role: "assistant",
      content: assistantMsg,
      createdAt: replyTime,
    });
  }
  console.log(`  Created ${chatTopics.length * 2} AI conversation messages`);

  // ─── 6. Seed Page Views ──────────────────────────────────────
  console.log("Creating page view history...");
  const paths = ["/", "/app", "/app/schedule", "/app/energy", "/app/insight", "/app/ai", "/admin", "/app/settings"];
  const userAgents = [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/119.0.0.0 Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
  ];

  for (let i = 0; i < 80; i++) {
    const pvTime = new Date();
    pvTime.setDate(pvTime.getDate() - randInt(0, 13));
    pvTime.setHours(randInt(8, 23), randInt(0, 59), randInt(0, 59), 0);

    await db.insert(pageViews).values({
      path: pick(paths),
      visitorId: `mock_visitor_${randInt(1, 5)}_${userId}`,
      userId,
      userAgent: pick(userAgents),
      referer: pick(["https://www.google.com/", "https://www.flowtime.xin/", "", "https://www.kimi.com/"]),
      createdAt: pvTime,
    });
  }
  console.log(`  Created 80 page view records`);

  // ─── 7. Seed Feature Usage ───────────────────────────────────
  console.log("Creating feature usage stats...");
  const features = [
    "schedule_create", "schedule_create", "schedule_create", "schedule_create",
    "schedule_update", "schedule_update",
    "schedule_delete",
    "ai_chat", "ai_chat", "ai_chat", "ai_chat", "ai_chat",
    "ai_clear",
    "login", "login", "login", "login", "login",
    "energy_view", "energy_view", "energy_view",
    "insight_view", "insight_view",
    "register",
  ];

  for (let i = 0; i < 60; i++) {
    const fuTime = new Date();
    fuTime.setDate(fuTime.getDate() - randInt(0, 13));
    fuTime.setHours(randInt(8, 23), randInt(0, 59), 0, 0);

    await db.insert(featureUsage).values({
      feature: pick(features),
      userId,
      detail: null,
      createdAt: fuTime,
    });
  }
  console.log(`  Created 60 feature usage records`);

  console.log("\n=== Mock data seeding complete! ===");
  console.log(`Admin user (${ADMIN_EMAIL}) now has:`);
  console.log(`  - Energy profile: morning chronotype with custom curve`);
  console.log(`  - ${scheduleCount} schedules over 14 days`);
  console.log(`  - ${chatTopics.length} AI conversation threads`);
  console.log(`  - 80 page view records`);
  console.log(`  - 60 feature usage records`);
  process.exit(0);
}

seedMock().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
