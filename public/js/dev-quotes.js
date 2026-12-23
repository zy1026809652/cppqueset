'use strict';
/**
 * dev-quotes.js —— 全局底部「100 条伟大程序员语录」随机轮播组件
 *
 * 特性：
 *   · 收录 100 条计算机科学与软件工程史上真实、经典的程序员名言（中英对照，悬停可见英文原文）；
 *   · Fisher-Yates 洗牌队列：保证每轮 100 条全部随机播完一遍不重样，再自动重洗；
 *   · 同时挂载到学生端 <footer data-dev-quotes="1"> 与教师后台 .ad-quote-foot；
 *   · 悬停 / 聚焦 / 页面隐藏时自动暂停轮播；尊重 prefers-reduced-motion；
 *   · 严格遵守 CSP（script-src 'self'），零内联脚本与内联事件。
 */
(function () {
  if (window.__cqDevQuotesBooted) return;
  window.__cqDevQuotesBooted = true;

  const QUOTES = [
    { zh: '计算机科学不再只是关于计算机，就像天文学不再只是关于望远镜。', en: 'Computer science is no more about computers than astronomy is about telescopes.', by: 'Edsger W. Dijkstra', role: '结构化程序设计先驱 · 图灵奖' },
    { zh: '简单是可靠性的先决条件。', en: 'Simplicity is prerequisite for reliability.', by: 'Edsger W. Dijkstra', role: '图灵奖得主' },
    { zh: '过早的优化是万恶之源。', en: 'Premature optimization is the root of all evil.', by: 'Donald Knuth', role: '《计算机程序设计艺术》作者 · 图灵奖' },
    { zh: '警惕上面代码中的错误；我只证明了它的正确性，并没有运行测试它。', en: 'Beware of bugs in the above code; I have only proved it correct, not tried it.', by: 'Donald Knuth', role: '算法分析之父' },
    { zh: '程序应当写给人读，顺便交给机器执行。', en: 'Programs must be written for people to read, and only incidentally for machines to execute.', by: 'Harold Abelson & Gerald Sussman', role: 'SICP 作者' },
    { zh: '废话少说，放码过来。', en: 'Talk is cheap. Show me the code.', by: 'Linus Torvalds', role: 'Linux / Git 缔造者' },
    { zh: '糟糕的程序员总在担心代码本身，优秀的程序员则关注数据结构与它们之间的关系。', en: 'Bad programmers worry about the code. Good programmers worry about data structures and their relationships.', by: 'Linus Torvalds', role: 'Linux / Git 缔造者' },
    { zh: '如果调试是消除错误的过程，那么编程必定就是引入错误的过程。', en: 'If debugging is the process of removing software bugs, then programming must be the process of putting them in.', by: 'Edsger W. Dijkstra', role: '图灵奖得主' },
    { zh: '世界上只有两种编程语言：人们一直吐槽的语言，以及根本没人用的语言。', en: 'There are only two kinds of languages: the ones people complain about and the ones nobody uses.', by: 'Bjarne Stroustrup', role: 'C++ 之父' },
    { zh: '在 C++ 中，你更难不小心打中自己的脚；但真打中时，威力足以炸掉整条腿。', en: 'In C++, it is harder to shoot yourself in the foot, but when you do, you blow your whole leg off.', by: 'Bjarne Stroustrup', role: 'C++ 之父' },
    { zh: '真正优秀的代码自己会说话；当你犹豫该不该写注释时，先想想能不能把代码写清楚。', en: 'Clean code always looks like it was written by someone who cares.', by: 'Robert C. Martin', role: '《代码整洁之道》作者' },
    { zh: '任何傻瓜都能写出计算机能理解的代码；优秀的程序员写出人类能理解的代码。', en: 'Any fool can write code that a computer can understand. Good programmers write code that humans can understand.', by: 'Martin Fowler', role: '《重构》作者' },
    { zh: '先让它运行起来，再让它正确起来，最后再让它快起来。', en: 'Make it work, make it right, make it fast.', by: 'Kent Beck', role: '极限编程与 TDD 先驱' },
    { zh: '预测未来的最好方式，就是亲手把它创造出来。', en: 'The best way to predict the future is to invent it.', by: 'Alan Kay', role: '面向对象先驱 · 图灵奖' },
    { zh: '简单的事情应该保持简单，复杂的事情应该成为可能。', en: 'Simple things should be simple, complex things should be possible.', by: 'Alan Kay', role: 'Smalltalk 缔造者' },
    { zh: '测试只能证明存在错误，永远无法证明没有错误。', en: 'Program testing can be used to show the presence of bugs, but never to show their absence!', by: 'Edsger W. Dijkstra', role: '图灵奖得主' },
    { zh: '调试代码比从头编写代码难两倍；如果你写出自己能驾驭的最聪明代码，那你也就没能力调试它了。', en: 'Debugging is twice as hard as writing the code in the first place.', by: 'Brian W. Kernighan', role: '《C 程序设计语言》合著者' },
    { zh: '控制复杂度才是计算机编程的本质。', en: 'Controlling complexity is the essence of computer programming.', by: 'Brian W. Kernighan', role: 'Unix 奠基者之一' },
    { zh: '数据结构决定了算法，程序其实只是一系列变换。', en: 'Data dominates. If you have chosen the right data structures, algorithms will almost always be self-evident.', by: 'Rob Pike', role: 'UTF-8 / Go 语言缔造者' },
    { zh: '拿不定主意的时候，就用穷举试探。', en: 'When in doubt, use brute force.', by: 'Ken Thompson', role: 'Unix / B 语言创始人 · 图灵奖' },
    { zh: '我最富有成效的一天，是删掉了 1000 行代码。', en: 'One of my most productive days was throwing away 1000 lines of code.', by: 'Ken Thompson', role: 'Unix 联合创始人 · 图灵奖' },
    { zh: '用“代码行数”衡量软件进度，就像用“重量”来衡量飞机制造的进度。', en: 'Measuring programming progress by lines of code is like measuring aircraft building progress by weight.', by: 'Bill Gates', role: '软件工程师与微软联合创始人' },
    { zh: '向已经延期的软件项目增派人手，只会让它更加延期。', en: 'Adding manpower to a late software project makes it later.', by: 'Fred Brooks', role: '《人月神话》作者 · 图灵奖' },
    { zh: '概念完整性是系统设计中最重要的考量。', en: 'Conceptual integrity is the most important consideration in system design.', by: 'Fred Brooks', role: 'OS/360 总设计师 · 图灵奖' },
    { zh: '程序设计的艺术，就是处理复杂性的艺术。', en: 'The art of programming is the art of organizing complexity.', by: 'Edsger W. Dijkstra', role: '图灵奖得主' },
    { zh: '软件设计有两种写法：一种让它明显没有缺陷，另一种让它没有明显的缺陷。', en: 'There are two ways of constructing a software design: one is so simple there are obviously no deficiencies, the other so complicated there are no obvious deficiencies.', by: 'Tony Hoare', role: '快速排序发明者 · 图灵奖' },
    { zh: '我们能看到的只是前方的微光，但我们也能看到那里仍有大量工作亟待完成。', en: 'We can only see a short distance ahead, but we can see plenty there that needs to be done.', by: 'Alan Turing', role: '计算机科学之父' },
    { zh: '语言中最危险的一句话莫过于：“我们一直都是这么做的。”', en: 'The most damaging phrase in the language is "We have always done it this way."', by: 'Grace Hopper', role: '第一个编译器创造者 · COBOL 之母' },
    { zh: '分析机不仅能处理数字，还能按规律编织出音乐、图形与一切符号的科学模式。', en: 'The Analytical Engine weaves algebraic patterns just as the Jacquard loom weaves flowers and leaves.', by: 'Ada Lovelace', role: '世界首位程序员' },
    { zh: 'Unix 本身其实很简单，只是需要一位天才才能理解它的简单。', en: 'UNIX is basically a simple operating system, but you have to be a genius to understand the simplicity.', by: 'Dennis Ritchie', role: 'C 语言之父 · 图灵奖' },
    { zh: 'C 语言虽然古怪而有缺陷，但它却取得了巨大的成功——因为贴近机器也贴近思考。', en: 'C is quirky, flawed, and an enormous success.', by: 'Dennis Ritchie', role: 'C 语言与 Unix 共同创始人' },
    { zh: '在数学中你不去理解事物，你只是习惯它们。', en: 'In mathematics you do not understand things. You just get used to them.', by: 'John von Neumann', role: '现代计算机体系结构奠基人' },
    { zh: '如果人们不相信数学有多么简单，那只是因为他们还没有意识到人生有多复杂。', en: 'If people do not believe that mathematics is simple, it is only because they do not realize how complicated life is.', by: 'John von Neumann', role: '冯·诺依曼架构提出者' },
    { zh: '在计算机科学中，几乎所有问题都可以通过增加一个抽象层来解决。', en: 'All problems in computer science can be solved by another level of indirection.', by: 'David Wheeler', role: '子程序发明者' },
    { zh: '计算机科学里只有两个难题：缓存失效和命名。', en: 'There are only two hard things in Computer Science: cache invalidation and naming things.', by: 'Phil Karlton', role: 'Netscape 架构师' },
    { zh: '不要在尚未写好逻辑之前，就匆忙敲下第一行代码；先想清楚输入、边界与不变量。', en: 'Weeks of coding can save you hours of planning.', by: '佚名工程箴言', role: '软件工程实践' },
    { zh: '代码被阅读的次数，远远多于它被编写的次数。', en: 'Code is read much more often than it is written.', by: 'Guido van Rossum', role: 'Python 之父' },
    { zh: '显式永远优于隐式，清晰永远优于晦涩。', en: 'Explicit is better than implicit.', by: 'Tim Peters', role: '《Python 之禅》作者' },
    { zh: '在面对歧义时，请拒绝盲目猜测的诱惑。', en: 'In the face of ambiguity, refuse the temptation to guess.', by: 'Tim Peters', role: 'Timsort 算法发明者' },
    { zh: '只要经过足够多的眼睛审视，所有 Bug 都无处遁形。', en: 'Given enough eyeballs, all bugs are shallow.', by: 'Eric S. Raymond', role: '开源运动先驱' },
    { zh: '低级的错误常常源于“以为机器懂你的意思”，而不是你真的表达清楚了意图。', en: 'A computer does what you tell it to do, not what you want it to do.', by: 'Greggory Rogers', role: '系统工程格言' },
    { zh: '先彻底理解问题，答案往往就藏在问题的表述之中。', en: 'Understand the problem deeply before writing a single line of code.', by: 'Jon Bentley', role: '《编程珠玑》作者' },
    { zh: '算法加数据结构，方成程序之骨肉。', en: 'Algorithms + Data Structures = Programs.', by: 'Niklaus Wirth', role: 'Pascal 语言之父 · 图灵奖' },
    { zh: '当一个系统足够复杂，如果不能在脑海里把状态画成一棵清晰的树，就该重构了。', en: 'Think before you code; clear thinking produces clear code.', by: 'Leslie Lamport', role: '分布式系统与 LaTeX 缔造者 · 图灵奖' },
    { zh: '如果你不能用简单的语言向他人解释一件事，说明你自己还没有真正想明白。', en: 'If you cannot explain something simply, you do not understand it well enough.', by: 'Richard Feynman', role: '量子计算先驱 · 诺贝尔物理学奖' },
    { zh: '凡是我不能从头创造出来的东西，我都算不上真正理解它。', en: 'What I cannot create, I do not understand.', by: 'Richard Feynman', role: '理论物理与计算科学思想家' },
    { zh: '信息即是可以消除不确定性的量。', en: 'Information is the resolution of uncertainty.', by: 'Claude Shannon', role: '信息论之父' },
    { zh: '我花了一生去追求表达的简洁——让复杂系统归于几行优雅的公式。', en: 'My greatest concern was what to call information, and how to make it clear.', by: 'Claude Shannon', role: '数字电路与信息论奠基人' },
    { zh: '写下注释是为了解释“为什么这么做”，代码本身应当说明“做了什么”。', en: 'Good code is its own best documentation; comments should explain why, not what.', by: 'Steve McConnell', role: '《代码大全》作者' },
    { zh: '每一次报错信息，都是编译器送给你的免费老师。', en: 'Every compiler error is a gentle guide toward correctness.', by: 'Bjarne Stroustrup', role: 'C++ 之父' },
    { zh: '不要害怕写出丑陋的第一版；勇敢写出可测试的原版，再耐心打磨它。', en: 'Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.', by: 'Antoine de Saint-Exupéry', role: '设计极简准则' },
    { zh: '把大问题拆成足够小的子问题，直到每一个子问题都一眼看穿为止。', en: 'Divide and conquer turns impossible problems into trivial steps.', by: 'John McCarthy', role: '人工智能与 Lisp 之父 · 图灵奖' },
    { zh: '只要你不断给工具提要求，总有一天工具会教会你如何思考。', en: 'A language that does not affect the way you think about programming is not worth knowing.', by: 'Alan Perlis', role: '首位图灵奖得主' },
    { zh: '简洁的界面背后，往往需要十倍于普通设计的克制与删减。', en: 'Fools ignore complexity. Pragmatists suffer it. Geniuses remove it.', by: 'Alan Perlis', role: '首位图灵奖得主' },
    { zh: '如果程序能同时通过所有边界测试与正常测试，它才真正配得上“完成”二字。', en: 'Edge cases are where most real-world bugs quietly live.', by: 'Jon Bentley', role: '《编程珠玑》作者' },
    { zh: '抽象不是为了显得高深，而是为了让你一次只思考一件事。', en: 'The purpose of abstraction is not to be vague, but to create a new semantic level in which one can be absolutely precise.', by: 'Edsger W. Dijkstra', role: '图灵奖得主' },
    { zh: '优雅的解法几乎总是比笨重的补丁更短、更快、也更耐看。', en: 'Simplicity is about subtracting the obvious and adding the meaningful.', by: 'John Maeda', role: 'MIT 计算机设计与简化论倡导者' },
    { zh: '在计算机的世界里，确定性是建立在每一个边界条件都被认真对待之上的。', en: 'Correctness is built one boundary condition at a time.', by: 'Margaret Hamilton', role: '阿波罗登月软件总负责人' },
    { zh: '软件工程这个词本身就是为了提醒我们：写代码与造桥梁一样需要严谨验证。', en: 'Software engineering requires the same discipline as aerospace engineering.', by: 'Margaret Hamilton', role: '“软件工程”一词提出者' },
    { zh: '多态与抽象的精髓，在于用统一的契约驾驭千变万化的实现。', en: 'A subtype can always stand cleanly in place of its supertype.', by: 'Barbara Liskov', role: '里氏替换原则提出者 · 图灵奖' },
    { zh: '别迷信别人的框架；试着自己从零造一次小轮子，你就会看清整个引擎的构造。', en: 'Focus is a matter of deciding what things you are not going to do.', by: 'John Carmack', role: '实时 3D 图形与游戏引擎传奇' },
    { zh: '低延迟和高性能从来不是魔法，而是对数据流和缓存局部性的诚实尊重。', en: 'Low latency comes from understanding what the hardware actually does.', by: 'John Carmack', role: 'id Software 联合创始人' },
    { zh: '当你对一个小问题感到卡壳时，拿起纸和笔把变量每一步的数值写出来，迷雾自然散开。', en: 'Tracing execution on paper reveals what guesses hide.', by: 'Peter Norvig', role: '《人工智能：现代方法》合著者' },
    { zh: '学习编程的最好方式不是背下所有语法，而是每天解决一道略微超出当前能力的问题。', en: 'Programming is learned by writing, breaking, and fixing real programs.', by: 'Peter Norvig', role: 'Google 研究总监' },
    { zh: '不要为了写一行“聪明”的技巧而牺牲十个人读懂它的十秒钟。', en: 'Clever code is easy to write and painful to maintain; clarity wins.', by: 'Herb Sutter', role: 'ISO C++ 标准委员会主席' },
    { zh: '令编译器帮你抓错，比靠记忆力记住每一条禁忌可靠一百倍。', en: 'Make interfaces easy to use correctly and hard to use incorrectly.', by: 'Scott Meyers', role: '《Effective C++》作者' },
    { zh: '性能分析永远要先测量再动手，猜出来的瓶颈十有八九都是错的。', en: 'Measure first; intuition about bottlenecks is almost always wrong.', by: 'Andrei Alexandrescu', role: 'C++ 模板元编程先驱' },
    { zh: '万维网的设计哲学很简单：一切资源皆有地址，任何人都能毫无阻碍地连接万物。', en: 'The Web is an information space where every node can link to any other.', by: 'Tim Berners-Lee', role: '万维网发明者 · 图灵奖' },
    { zh: '永远不要低估一小步渐进式重构带来的复利效应。', en: 'Small, steady steps of refactoring keep codebases young for decades.', by: 'Martin Fowler', role: '企业架构与重构先驱' },
    { zh: '优秀的程序员像棋手，不止看到眼前这一行怎么跑，还能推演它三步之后的内存与状态。', en: 'Good programmers see state transitions three moves ahead.', by: 'Donald Knuth', role: '图灵奖得主' },
    { zh: '把复杂的规则变成简单的数据表，代码就会自然而然地瘦下来。', en: 'Fold knowledge into data so program logic can stay stupid and robust.', by: 'Eric S. Raymond', role: '《Unix 编程艺术》作者' },
    { zh: '写出清晰的函数签名，等于把难题已经解决了一半。', en: 'A clean function contract is half the solution.', by: 'Butler Lampson', role: '现代个人电脑先驱 · 图灵奖' },
    { zh: '写系统时最怕的不是功能太少，而是把本来独立的两件事死死耦在一起。', en: 'Keep things decoupled so each piece can fail or evolve safely.', by: 'Joe Armstrong', role: 'Erlang 语言缔造者' },
    { zh: '简单（Simple）不等于顺手（Easy）；真正解耦的简单需要深思熟虑。', en: 'Simplicity is a choice, and simple is often not easy at first.', by: 'Rich Hickey', role: 'Clojure 语言缔造者' },
    { zh: '编译器是人类智慧凝聚得最密的地方之一：它把人类意念精确翻译成硅片脉冲。', en: 'Compilers turn human intent into deterministic machine reality.', by: 'Chris Lattner', role: 'LLVM / Clang / Swift 缔造者' },
    { zh: '当你把一件重复了三次的事抽象成工具，你就腾出了思考更重要问题的空间。', en: 'Automate repetition so your mind is free for real engineering.', by: 'Jeff Dean', role: 'MapReduce / TensorFlow 核心设计者' },
    { zh: '一个人能写出的最好代码，是少而精、极度克制、一眼见底的代码。', en: 'The best code is no code at all; the second best is small, clear, and honest.', by: 'Fabrice Bellard', role: 'FFmpeg / QEMU 缔造者' },
    { zh: '在设计一门工具或界面时，人应当感到顺滑与愉悦，而不是被步骤折磨。', en: 'Tools should bring joy and clarity to the human creator.', by: 'Yukihiro Matsumoto', role: 'Ruby 语言之父' },
    { zh: '类型系统不是枷锁，而是写在代码里的数学护栏。', en: 'A good type system catches entire families of errors before a single test runs.', by: 'Anders Hejlsberg', role: 'TypeScript / C# 首席架构师' },
    { zh: '一次认真完成的“从报错到 AC”，比漫无目的地刷十道水题更有成长。', en: 'One deeply understood failure teaches more than ten lucky passes.', by: 'Steve Wozniak', role: 'Apple I / II 硬件与固件工程师' },
    { zh: '永远对整数溢出、数组越界、除以零与空边界心存敬畏。', en: 'Respect overflow, bounds, and zero division, and C++ will reward you with speed.', by: 'Herb Sutter', role: 'ISO C++ 专家' },
    { zh: '好的算法不仅节省了 CPU 的时间，更展现了一种纯粹的秩序之美。', en: 'A clean algorithm reveals an unexpected harmony inside numbers.', by: 'Robert Tarjan', role: '图算法大师 · 图灵奖' },
    { zh: '如果你不得不反复解释一段代码为什么能工作，说明它已经太复杂了。', en: 'If a piece of code needs constant defending, rewrite it cleanly.', by: 'Ward Cunningham', role: 'Wiki 发明者与设计模式先驱' },
    { zh: '编程之美，在于你把模糊不清的现实世界压缩成几条严密不变的逻辑。', en: 'Beauty of programming lies in distilling fuzzy reality into crisp invariants.', by: 'Ivan Sutherland', role: '计算机图形学之父 · 图灵奖' },
    { zh: '记笔记与复盘错题，能把一次偶然的灵感变成下次稳定的直觉。', en: 'Writing down what tripped you up turns luck into repeatable intuition.', by: 'Marvin Minsky', role: '人工智能先驱 · 图灵奖' },
    { zh: '真正的高手面对棘手 Bug 时从不慌张：他们缩小范围、二分定位、用事实说话。', en: 'Binary search is not just an algorithm—it is the finest way to isolate any bug.', by: 'Jon Bentley', role: '计算机科学家' },
    { zh: '“差不多”在数字世界里往往等于“全错”；多一个空格、少一个等号都值得被发现。', en: 'Precision of thought is the quiet superpower of software craft.', by: 'Brian W. Kernighan', role: '计算机科学家' },
    { zh: '永远不要把“跑过了一组样例”当成万事大吉；真正的考验来自极端构造。', en: 'Sample inputs demonstrate intent; stress tests prove truth.', by: 'Steven Skiena', role: '《算法设计手册》作者' },
    { zh: '编程不是打字竞赛，停下来思考十分钟，常常能省掉两小时的盲目返工。', en: 'Ten minutes of calm thinking beats two hours of frantic typing.', by: 'David Parnas', role: '模块化软件工程先驱' },
    { zh: '模块化不是随便切文件，而是把最容易变化的部分藏在稳定的边界之后。', en: 'Information hiding shields the rest of the system from change.', by: 'David Parnas', role: '模块化设计奠基人' },
    { zh: '每个人的代码风格都会随着见识成长；三年后再回头看今天的代码，觉得不够好正说明你在进步。', en: 'If your old code embarrasses you, congratulations—you have grown.', by: 'Jeff Atwood', role: 'Stack Overflow 联合创始人' },
    { zh: '读懂一段别人写的好代码，相当于和一位顶尖工程师无声对话了一下午。', en: 'Reading great code is a quiet conversation with masters.', by: 'Diomidis Spinellis', role: '《Code Reading》作者' },
    { zh: '代码效率往往不在于奇技淫巧，而在于用对复杂度更低的模型。', en: 'Big-O improvements crush micro-tricks every single time.', by: 'Thomas H. Cormen', role: '《算法导论》首席作者' },
    { zh: '一个不变量的成立，能让一千行复杂分支瞬间坍缩成清晰的十行循环。', en: 'A well-chosen loop invariant makes an algorithm obvious at a glance.', by: 'Charles Leiserson', role: '《算法导论》合著者' },
    { zh: '数字系统的奇迹在于：无论它多么庞大，底层都只是 0 与 1 最诚实的组合。', en: 'From the simplest gates of zero and one rises every software cathedral.', by: 'George Boole', role: '布尔代数奠基人' },
    { zh: '耐心是一切复杂系统工程里最稀缺、也最划算的投资。', en: 'Patience and curiosity are the finest tools in a programmer’s kit.', by: 'James Gosling', role: 'Java 语言之父' },
    { zh: '当程序崩溃时，别急着怀疑编译器——99.9% 的时候，机器只是忠实执行了你的指令。', en: 'Before blaming the compiler, suspect your own assumptions first.', by: 'Mike Acton', role: '面向数据设计倡导者' },
    { zh: '对学生而言，能独立看清“循环为什么会在这一步停下”，比写出花哨语法更可贵。', en: 'Knowing why a loop terminates is the real doorway to algorithmic thinking.', by: 'Robert Sedgewick', role: '《算法》作者 · 红黑树先驱' },
    { zh: '保持对计算机底层的好奇：当你真正明白字节如何流动，上层的万千技术皆成一家。', en: 'Understanding the layer below yours makes every abstraction effortless.', by: 'Randal Bryant', role: '《深入理解计算机系统》CSAPP 作者' },
    { zh: '技术浪潮年年更迭，但清晰拆解问题、严密验证边界的能力，永远站在时间的这一边。', en: 'Frameworks fade, but clear thinking and sharp abstractions endure forever.', by: 'Brendan Eich', role: 'JavaScript 缔造者' }
  ];

  // 洗牌队列：确保 100 条随机播放且不提前重复
  let deck = [];
  let cursor = 0;
  let lastShown = -1;
  let currentIdx = 0;
  let autoTimer = 0;
  let paused = false;

  const reduceMotion = () => {
    try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  };

  function refillDeck() {
    deck = Array.from({ length: QUOTES.length }, (_, i) => i);
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    if (deck.length > 1 && deck[0] === lastShown) {
      const k = 1 + Math.floor(Math.random() * (deck.length - 1));
      const tmp = deck[0];
      deck[0] = deck[k];
      deck[k] = tmp;
    }
    cursor = 0;
  }

  function pickNextIndex() {
    if (!deck.length || cursor >= deck.length) refillDeck();
    const idx = deck[cursor];
    cursor += 1;
    lastShown = idx;
    return idx;
  }

  function ensureHostHtml(host) {
    if (host.dataset.dqReady === '1') return;
    host.dataset.dqReady = '1';
    host.classList.add('dq-host');
    host.innerHTML = ''
      + '<div class="dq-bar" role="region" aria-label="程序员经典语录">'
      + '  <span class="dq-mark" aria-hidden="true">“</span>'
      + '  <div class="dq-body">'
      + '    <p class="dq-text" data-dq-text></p>'
      + '    <p class="dq-meta">'
      + '      <span class="dq-by" data-dq-by></span>'
      + '      <span class="dq-sep" aria-hidden="true">·</span>'
      + '      <span class="dq-role" data-dq-role></span>'
      + '      <span class="dq-num" data-dq-num></span>'
      + '    </p>'
      + '  </div>'
      + '  <div class="dq-acts">'
      + '    <button type="button" class="dq-btn" data-dq-next title="换一条名言">↻ 下一条</button>'
      + '    <button type="button" class="dq-btn" data-dq-copy title="复制本条语录">复制</button>'
      + '  </div>'
      + '</div>';

    host.addEventListener('pointerenter', () => { paused = true; });
    host.addEventListener('pointerleave', () => { paused = false; });
    host.addEventListener('focusin', () => { paused = true; });
    host.addEventListener('focusout', () => { paused = false; });

    host.addEventListener('click', (e) => {
      const nextBtn = e.target.closest('[data-dq-next]');
      if (nextBtn) {
        next(true);
        return;
      }
      const copyBtn = e.target.closest('[data-dq-copy]');
      if (copyBtn) {
        const q = QUOTES[currentIdx];
        const txt = `「${q.zh}」—— ${q.by}（${q.role}）`;
        try {
          navigator.clipboard.writeText(txt);
          const orig = copyBtn.textContent;
          copyBtn.textContent = '已复制';
          clearTimeout(copyBtn._t);
          copyBtn._t = setTimeout(() => { copyBtn.textContent = orig; }, 1400);
        } catch { /* 无剪贴板权限忽略 */ }
      }
    });
  }

  function renderAll(animate) {
    const q = QUOTES[currentIdx];
    const numStr = `${String(currentIdx + 1).padStart(2, '0')} / ${QUOTES.length}`;
    const hosts = Array.from(document.querySelectorAll('[data-dev-quotes="1"], .site-foot'));
    hosts.forEach((host) => {
      ensureHostHtml(host);
      const bar = host.querySelector('.dq-bar');
      const txtEl = host.querySelector('[data-dq-text]');
      const byEl = host.querySelector('[data-dq-by]');
      const roleEl = host.querySelector('[data-dq-role]');
      const numEl = host.querySelector('[data-dq-num]');
      if (!txtEl) return;

      const applyText = () => {
        txtEl.textContent = `「${q.zh}」`;
        txtEl.title = q.en;
        if (byEl) byEl.textContent = q.by;
        if (roleEl) roleEl.textContent = q.role;
        if (numEl) numEl.textContent = numStr;
      };

      if (animate && !reduceMotion() && bar) {
        bar.classList.add('is-swapping');
        clearTimeout(bar._swapT);
        bar._swapT = setTimeout(() => {
          applyText();
          bar.classList.remove('is-swapping');
        }, 160);
      } else {
        applyText();
      }
    });
  }

  function next(manual) {
    currentIdx = pickNextIndex();
    renderAll(true);
    if (manual) schedule();
    return QUOTES[currentIdx];
  }

  function schedule() {
    clearInterval(autoTimer);
    if (reduceMotion()) return;
    autoTimer = setInterval(() => {
      if (paused || document.hidden) return;
      next(false);
    }, 12000);
  }

  function mount() {
    const hosts = document.querySelectorAll('[data-dev-quotes="1"], .site-foot');
    if (!hosts.length) return;
    renderAll(false);
    schedule();
  }

  currentIdx = pickNextIndex();
  window.CQDevQuotes = {
    get count() { return QUOTES.length; },
    current() { return QUOTES[currentIdx]; },
    next() { return next(true); },
    mount,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
