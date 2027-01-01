import { Lesson, Segment } from "@/lesson/index.ts";
import {
  CityThenAge,
  FourPlaces,
  Halves,
  IndexAndTable,
  inGroups,
  JumpsBack,
  OfHundred,
  OneLook,
  Shelf,
} from "./pictures.tsx";
import {
  AskTheDatabase,
  Hunt,
  LongerList,
  PhoneBook,
  Playground,
  PriceOfWriting,
  Race,
  WhereTheyCross,
} from "./tries.tsx";

const SQLITE = "https://www.sqlite.org/queryplanner.html";
const POSTGRES = "https://www.postgresql.org/docs/current/indexes-intro.html";
const POSTGRES_COLUMNS = "https://www.postgresql.org/docs/current/indexes-multicolumn.html";
const ANALYZE = "https://www.sqlite.org/lang_analyze.html";

export default (
  <Lesson
    intro="100 万人里找一个人，为什么只要眨眼的工夫？又为什么有时候，加了索引反而更慢？"
    open="朋友说：“索引能让查询变快，那我给每一列都加上。”你会怎么劝？"
    points={[
      "每个索引都是另存的一份，写入时都要更新",
      "取的行很多时，走索引反而更慢",
      "多列的索引，要看列的顺序和查询条件",
    ]}
    sandbox={<Playground />}
    next={[
      { question: "真的索引一次能分成几百份，不只两份。100 万行要翻几次？", lesson: "btree" },
      { question: "两个人同时买最后一张票，数据库听谁的？", stage: "together" },
      { question: "一本书只能放在一个架子上，图书馆怎么让你按作者和主题都找得到？" },
    ]}
    sources={[
      {
        fact: "排好序的数据可以每次排除一半，没有索引就得读完整张表。",
        title: "SQLite：查询规划",
        url: SQLITE,
      },
      {
        fact: "建了索引以后，每次写入都要同步更新它。",
        title: "PostgreSQL：索引介绍",
        url: POSTGRES,
      },
      {
        fact: "多列索引在条件包含最前面的列时最有效。",
        title: "PostgreSQL：多列索引",
        url: POSTGRES_COLUMNS,
      },
      { fact: "数据库收集统计信息，用来选择查询的做法。", title: "SQLite：ANALYZE", url: ANALYZE },
    ]}
    endMinutes={4}
  >
    <Segment
      id="half"
      title="一次排除一半"
      minutes={4}
      guess={{
        ask: "100 万人按姓名排好了队。运气最差的时候，要问几个人才能找到小林？",
        slider: {
          min: 0,
          max: 6,
          step: 0.05,
          start: 3,
          show: (power) => `${inGroups(Math.round(10 ** power))} 个`,
        },
        right: (power) => 10 ** power >= 15 && 10 ** power <= 25,
        answer: "最多 20 个",
      }}
      attempt={{ do: <Hunt />, todo: "先找到小林" }}
      explain={
        <>
          <p>
            队伍<b>排好了序</b>，所以问一个人，就能排除他前面或后面的所有人。
          </p>
          <Halves />
          <p>
            数据库的<b>索引</b>，就是另外存的一份排好序的名单。
          </p>
        </>
      }
      question={{
        ask: "队伍从 100 万人变成 200 万人。每次都问正中间的人，最多要多问几次？",
        options: ["多 1 次", "多 10 次", "多 20 次", "多 100 万次"],
        right: "多 1 次",
        why: "第一次就排除了多出来的那一半，后面和原来一模一样。",
        smaller: {
          ask: "200 万人里，问一次正中间的人以后，还剩多少人？",
          picture: <OneLook />,
          options: ["100 万人", "199 万人"],
          right: "100 万人",
          leads: "这正好是你刚才找过的那个队伍。回到上面的问题，再选一次。",
        },
        hint: "100 万人最多问 20 次。200 万人问一次，就变成了 100 万人。",
        worked: "200 万人问 1 次，剩 100 万人。100 万人最多再问 20 次，一共 21 次。",
      }}
      deeper={{ title: "队伍有 10 亿人呢？", body: <LongerList /> }}
    />
    <Segment
      id="real"
      title="给真的数据库加索引"
      minutes={4}
      guess={{
        ask: "20 万人里按姓名找一个人。建了索引以后，会快多少？",
        options: ["大约 2 倍", "大约 10 倍", "几十倍，甚至上百倍"],
        right: "几十倍，甚至上百倍",
      }}
      attempt={{ do: <Race />, todo: "两个按钮都点一下" }}
      explain={
        <>
          <p>
            没有索引，数据库只能把 20 万行<b>从头看到尾</b>。有了索引，翻十几次就知道他在哪一行。
          </p>
          <IndexAndTable />
        </>
      }
      question={{
        ask: "表上有 3 个索引。现在新来一个人，数据库要做什么？",
        options: [
          "写入这一行，再更新 3 个索引",
          "只写入这一行",
          "只更新 3 个索引",
          "把 3 个索引全部重做",
        ],
        right: "写入这一行，再更新 3 个索引",
        why: "来一个人，要写 4 处。索引越多，写入越慢。",
        smaller: {
          ask: "只把小林写进表里，不动索引。这时按索引去找，找得到他吗？",
          picture: <FourPlaces />,
          options: ["找得到", "找不到"],
          right: "找不到",
          leads: "索引是另外存的一份，它还不知道小林来了。回到上面的问题，再选一次。",
        },
        hint: "想想三本按不同顺序排的名册。来了新人，每一本都要在正确的位置添一笔。",
        worked: "先把这一行写进表里。3 个索引各有一份排好序的名单，每份都要在对应位置加一条。",
      }}
      deeper={{ title: "写入到底会慢多少？", body: <PriceOfWriting /> }}
    />
    <Segment
      id="slower"
      title="索引反而更慢的时候"
      minutes={4}
      guess={{
        ask: "索引也有不划算的时候。取出多少人时，走索引开始比从头看到尾还慢？",
        options: ["不到三成", "超过一半", "几乎全部"],
        right: "不到三成",
      }}
      attempt={{ do: <WhereTheyCross />, todo: "至少比 4 个比例" }}
      explain={
        <>
          <p>
            索引只告诉你“在哪一行”。每找到一条，都要<b>再跳回表里</b>取整行。
          </p>
          <JumpsBack />
          <p>跳几次很快，跳十万次就不如从头读。数据库会先估计要取多少行，再决定用不用索引。</p>
        </>
      }
      question={{
        ask: "一张用户表，经常按下面三种条件查。给哪一列建索引，帮助最大？",
        options: [
          "邮箱，每个人都不同",
          "性别，大约各占一半",
          "城市，常见的只有几个",
          "是否同意条款，几乎都是“是”",
        ],
        right: "邮箱，每个人都不同",
        why: "条件越能把范围缩小，索引越有用。",
        smaller: {
          ask: "100 个人里，哪一种找法要取出的人最少？",
          picture: <OfHundred />,
          options: ["找某个邮箱", "找所有女性", "找同意条款的人"],
          right: "找某个邮箱",
          leads: "只取一行，就只用跳回表里一次。回到上面的问题，再选一次。",
        },
        hint: "取出的行越少，索引越划算。哪个条件只会找到一行？",
        worked: "按邮箱查，只找到一行。按性别查，要取大约一半，刚才的图里，这时走索引更慢。",
      }}
      deeper={{
        title: "书后面的索引，为什么没有“的”字？",
        body: (
          <p>
            因为几乎每一页都有“的”。照着索引翻，等于把整本书翻一遍，还不如直接从头读。数据库遇到这种列，也会选择不用索引。
          </p>
        ),
      }}
    />
    <Segment
      id="order"
      title="先按什么排，很要紧"
      minutes={3}
      guess={{
        ask: "电话簿先按姓、再按名排。只知道对方名叫“伟”，不知道姓，电话簿帮得上忙吗？",
        options: ["和按姓找一样快", "能快一点", "几乎帮不上"],
        right: "几乎帮不上",
      }}
      attempt={{ do: <PhoneBook />, todo: "只选姓试一次，只选名也试一次" }}
      explain={
        <>
          <p>
            索引也可以按好几列排：先按第一列，第一列相同才按第二列。条件里<b>有最前面那一列</b>
            ，要找的才会挨在一起。
          </p>
          <CityThenAge />
        </>
      }
      question={{
        ask: "书架先按作者排，同一位作者的书再按年份排。找哪一类书，得把整个书架看一遍？",
        options: ["2021 年出版的书", "李青写的书", "李青在 2021 年写的书", "李青最早的一本书"],
        right: "2021 年出版的书",
        why: "每位作者那里都可能有一本。查询没给出排在最前面的那一列，索引就帮不上忙。",
        smaller: {
          ask: "把三类书都抽出来看看。哪一类散在好几处？",
          picture: <Shelf />,
          options: ["李青的书", "李青 2021 年的书", "2021 年的书"],
          right: "2021 年的书",
          leads: "散开的书，只好一格一格去看。回到上面的问题，再选一次。",
        },
        hint: "知道作者，就能直接走到他那一格。哪一类书没有告诉你作者？",
        worked: "李青的书都在李青那一格，直接走过去就行。只知道 2021 年，每位作者那里都得看一眼。",
      }}
      deeper={{ title: "问问真的数据库会怎么做", body: <AskTheDatabase /> }}
    />
  </Lesson>
);
