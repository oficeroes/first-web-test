/**
 * Virtual File System (VFS) for the Windows 11 desktop simulation.
 * Persists folders and Python (.py) source files in localStorage with an
 * in-memory fallback when storage is unavailable or restricted.
 */

export const VFS_EVENTS = 'win11-vfs-change';

const STORAGE_KEY = 'win11_demo_vfs_v1';
const ILLEGAL_NAME_RE = /[<>:"/\\|?*\x00-\x1f]/;
const SYSTEM_ROOTS = [
  { label: '桌面', path: '/桌面', icon: 'desktop' },
  { label: '文档', path: '/文档', icon: 'documents' },
  { label: 'Python项目', path: '/文档/Python项目', icon: 'folder-code' },
  { label: '算法演示', path: '/文档/算法演示', icon: 'folder' },
  { label: '下载', path: '/下载', icon: 'downloads' },
];
const PROTECTED_PATHS = new Set(['/', '/桌面', '/文档', '/下载', '/文档/Python项目', '/文档/算法演示']);
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
const textEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

let memoryFallback = null;
let vfsNodes = null;
let idCounter = 1;

function byteSize(content) {
  if (typeof content !== 'string') return 0;
  return textEncoder ? textEncoder.encode(content).length : content.length;
}

function nowIso() {
  return new Date().toISOString();
}

function nextId(prefix) {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function normalizePath(rawPath) {
  if (typeof rawPath !== 'string') return '/';
  let p = rawPath.trim().replace(/\\/g, '/');
  // Accept Windows-style drive prefixes typed in the Explorer address bar.
  if (/^[a-zA-Z]:/.test(p)) {
    p = p.slice(2);
  }
  if (!p || p === '/' || p === '.') return '/';
  if (!p.startsWith('/')) p = `/${p}`;

  const parts = [];
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      parts.pop();
    } else {
      parts.push(seg);
    }
  }
  return parts.length === 0 ? '/' : `/${parts.join('/')}`;
}

function getParentPath(path) {
  const norm = normalizePath(path);
  if (norm === '/') return null;
  const idx = norm.lastIndexOf('/');
  return idx <= 0 ? '/' : norm.slice(0, idx);
}

function getBaseName(path) {
  const norm = normalizePath(path);
  if (norm === '/') return '本地磁盘 (C:)';
  const idx = norm.lastIndexOf('/');
  return norm.slice(idx + 1);
}

function joinPath(dirPath, name) {
  const base = normalizePath(dirPath);
  return base === '/' ? `/${name}` : `${base}/${name}`;
}

const ALLOWED_EXTS = new Set(['.py', '.txt']);

function getFileExt(name) {
  const lower = String(name || '').toLowerCase();
  const dot = lower.lastIndexOf('.');
  return dot >= 0 ? lower.slice(dot) : '';
}

function validateBaseName(rawName, isFile) {
  if (typeof rawName !== 'string') {
    throw new Error('名称不能为空');
  }
  const trimmed = rawName.trim();
  if (!trimmed) {
    throw new Error('名称不能为空');
  }
  if (trimmed === '.' || trimmed === '..') {
    throw new Error('名称不能为 "." 或 ".."');
  }
  if (ILLEGAL_NAME_RE.test(trimmed)) {
    throw new Error('名称不能包含 \\ / : * ? " < > | 等特殊字符');
  }
  if (trimmed.length > 100) {
    throw new Error('名称长度不能超过 100 个字符');
  }

  if (!isFile) {
    if (trimmed.endsWith('.')) {
      throw new Error('文件夹名称不能以句点结尾');
    }
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (trimmed.endsWith('.')) {
    throw new Error('仅支持创建 Python 文件（.py）或文本文档（.txt）');
  }
  const ext = getFileExt(lower);
  if (ext === '.py' || ext === '.txt') {
    const stem = trimmed.slice(0, -ext.length).trim();
    if (!stem) {
      throw new Error('文件名不能为空');
    }
    return `${stem}${ext}`;
  }
  if (trimmed.includes('.')) {
    throw new Error('当前系统仅支持 Python 文件（.py）与文本文档（.txt），不支持其他扩展名');
  }
  return `${trimmed}.py`;
}

function cloneNode(node) {
  if (!node) return null;
  const copy = {
    id: node.id,
    name: node.name,
    path: node.path,
    type: node.type,
    ext: node.ext,
    size: node.size,
    modified: node.modified,
  };
  if (node.type === 'file') {
    copy.content = node.content;
  }
  return copy;
}

function createDefaultEntries() {
  const ts = {
    root: '2026-12-20T09:00:00.000Z',
    desktop: '2026-12-27T14:20:00.000Z',
    docs: '2026-12-26T10:15:00.000Z',
    proj: '2026-12-28T09:40:00.000Z',
    algo: '2026-12-27T16:35:00.000Z',
    course: '2026-12-25T11:10:00.000Z',
    dl: '2026-12-28T08:05:00.000Z',
  };

  const makeFolder = (id, path, modified) => ({
    id,
    name: getBaseName(path),
    path,
    type: 'folder',
    ext: '',
    size: 0,
    modified,
  });

  const makeFile = (id, path, modified, content) => {
    const name = getBaseName(path);
    return {
      id,
      name,
      path,
      type: 'file',
      ext: getFileExt(name),
      size: byteSize(content),
      modified,
      content,
    };
  };

  return [
    makeFolder('dir-desktop', '/桌面', ts.desktop),
    makeFolder('dir-documents', '/文档', ts.docs),
    makeFolder('dir-python-proj', '/文档/Python项目', ts.proj),
    makeFolder('dir-algo-demo', '/文档/算法演示', ts.algo),
    makeFolder('dir-course-demo', '/文档/课程示例', ts.course),
    makeFolder('dir-downloads', '/下载', ts.dl),

    makeFile(
      'file-welcome-demo',
      '/桌面/welcome_demo.py',
      '2026-12-28T10:25:00.000Z',
      `"""
欢迎使用 Windows 11 Python 演示环境
双击文件资源管理器中的任意 .py 文件即可在此打开并运行。
"""

TITLE = "Python 3.12 语法演示"
VERSION = 3.12


def greet(user_name="演示者"):
    """生成欢迎信息。"""
    return f"你好，{user_name}！欢迎体验 {TITLE}"


def main():
    print("=" * 40)
    print(greet())
    print(f"当前运行版本: Python {VERSION}")
    print("=" * 40)

    squares = [n * n for n in range(1, 6)]
    print("1~5 的平方列表:", squares)
    print("平方总和:", sum(squares))

    for idx, val in enumerate(squares, start=1):
        print(f"  第 {idx} 项 -> {idx}^2 = {val}")


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-quick-sort',
      '/桌面/quick_sort.py',
      '2026-12-27T15:48:00.000Z',
      `"""快速排序（Quick Sort）分治实现。"""


def quick_sort(nums):
    """返回排序后的新列表，不修改原列表。"""
    if len(nums) <= 1:
        return nums

    pivot = nums[len(nums) // 2]
    left = [x for x in nums if x < pivot]
    middle = [x for x in nums if x == pivot]
    right = [x for x in nums if x > pivot]
    return quick_sort(left) + middle + quick_sort(right)


def main():
    data = [38, 27, 43, 3, 9, 82, 10, 27, 55]
    sorted_data = quick_sort(data)
    print("原始数组:", data)
    print("排序结果:", sorted_data)
    print("最小值:", min(sorted_data), "最大值:", max(sorted_data))


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-hello-world',
      '/文档/Python项目/hello_world.py',
      '2026-12-26T09:12:00.000Z',
      `# 第一个 Python 程序：变量、函数与 f-string 输出


def format_banner(message):
    line = "-" * 32
    return f"{line}\\n{message}\\n{line}"


def main():
    language = "Python"
    year = 2026
    topics = ["变量与类型", "条件与循环", "函数与模块", "数据结构"]

    print(format_banner(f"Hello, {language}! ({year})"))
    print("本节课核心内容:")
    for i, topic in enumerate(topics, start=1):
        print(f"  {i}. {topic}")


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-fibonacci',
      '/文档/Python项目/fibonacci.py',
      '2026-12-28T09:15:00.000Z',
      `"""斐波那契数列生成与黄金比例近似观察。"""


def fibonacci(count):
    """生成前 count 项斐波那契数列。"""
    if count <= 0:
        return []
    seq = [0, 1]
    while len(seq) < count:
        seq.append(seq[-1] + seq[-2])
    return seq[:count]


def main():
    n = 12
    seq = fibonacci(n)
    print(f"前 {n} 项斐波那契数列:")
    print(seq)
    print(f"第 {n} 项为 {seq[-1]}，总和为 {sum(seq)}")

    print("\\n相邻项比值逼近黄金分割 (0.618034):")
    for i in range(2, len(seq)):
        ratio = round(seq[i - 1] / seq[i], 6)
        print(f"  F({i - 1}) / F({i}) = {seq[i - 1]:>3} / {seq[i]:<3} ≈ {ratio}")


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-grade-analyzer',
      '/文档/Python项目/grade_analyzer.py',
      '2026-12-27T11:42:00.000Z',
      `"""班级成绩统计分析器。"""


def grade_level(score):
    if score >= 90:
        return "优秀"
    elif score >= 80:
        return "良好"
    elif score >= 60:
        return "及格"
    else:
        return "待提升"


def main():
    scores = [95, 82, 76, 88, 91, 64, 58, 84, 79, 93]
    names = ["林晓", "周明", "陈静", "赵宇", "王雪", "张浩", "李然", "吴桐", "郑凯", "黄琳"]

    avg_score = round(sum(scores) / len(scores), 2)
    print("=== 班级成绩分析报告 ===")
    print(f"参考人数: {len(scores)}")
    print(f"平均分:   {avg_score}")
    print(f"最高分:   {max(scores)}")
    print(f"最低分:   {min(scores)}")

    counts = {"优秀": 0, "良好": 0, "及格": 0, "待提升": 0}
    print("\\n学生成绩明细:")
    for name, score in zip(names, scores):
        level = grade_level(score)
        counts[level] = counts[level] + 1
        print(f"  {name}: {score} 分 [{level}]")

    print("\\n等级分布:")
    for level in counts:
        bar = "■" * counts[level]
        print(f"  {level:<3}: {counts[level]} 人  {bar}")


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-prime-sieve',
      '/文档/Python项目/prime_sieve.py',
      '2026-12-26T18:03:00.000Z',
      `"""埃拉托斯特尼筛法（Sieve of Eratosthenes）求素数。"""


def sieve_primes(limit):
    """返回 [2, limit] 范围内的全部素数。"""
    if limit < 2:
        return []

    is_prime = [True] * (limit + 1)
    is_prime[0] = False
    is_prime[1] = False

    p = 2
    while p * p <= limit:
        if is_prime[p]:
            for multiple in range(p * p, limit + 1, p):
                is_prime[multiple] = False
        p += 1

    return [num for num in range(2, limit + 1) if is_prime[num]]


def main():
    limit = 100
    primes = sieve_primes(limit)
    print(f"1 ~ {limit} 之间的素数共 {len(primes)} 个:")
    print(primes)
    print("这些素数之和:", sum(primes))


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-binary-search',
      '/文档/算法演示/binary_search.py',
      '2026-12-27T16:30:00.000Z',
      `"""二分查找（Binary Search）逐步追踪演示。"""


def binary_search(arr, target):
    """在升序列表中查找 target，返回索引或 -1。"""
    low = 0
    high = len(arr) - 1
    step = 0

    while low <= high:
        step += 1
        mid = (low + high) // 2
        val = arr[mid]
        print(f"第 {step} 步: low={low}, mid={mid}, high={high}, arr[mid]={val}")

        if val == target:
            return mid
        elif val < target:
            low = mid + 1
        else:
            high = mid - 1

    return -1


def main():
    nums = [3, 8, 12, 19, 25, 31, 42, 56, 68, 79, 91]
    target = 42
    print("有序数组:", nums)
    print(f"查找目标: {target}\\n")

    index = binary_search(nums, target)
    if index >= 0:
        print(f"\\n查找成功！目标 {target} 位于索引 {index}")
    else:
        print(f"\\n未找到目标 {target}")


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-bubble-sort',
      '/文档/算法演示/bubble_sort.py',
      '2026-12-26T15:18:00.000Z',
      `"""冒泡排序（Bubble Sort）带提前终止优化。"""


def bubble_sort(nums):
    arr = list(nums)
    n = len(arr)
    swaps = 0

    for i in range(n - 1):
        changed = False
        for j in range(n - 1 - i):
            if arr[j] > arr[j + 1]:
                temp = arr[j]
                arr[j] = arr[j + 1]
                arr[j + 1] = temp
                swaps += 1
                changed = True
        print(f"第 {i + 1} 轮结果: {arr}")
        if not changed:
            print("本轮无交换，提前结束排序。")
            break

    return arr, swaps


def main():
    data = [64, 34, 25, 12, 22, 11, 90]
    print("初始数组:", data)
    result, swaps = bubble_sort(data)
    print("最终排序:", result)
    print(f"总交换次数: {swaps}")


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-matrix-multiply',
      '/文档/算法演示/matrix_multiply.py',
      '2026-12-25T19:45:00.000Z',
      `"""二维列表实现矩阵乘法。"""


def matmul(a, b):
    rows_a = len(a)
    cols_a = len(a[0])
    cols_b = len(b[0])

    result = []
    for i in range(rows_a):
        row = []
        for j in range(cols_b):
            total = 0
            for k in range(cols_a):
                total += a[i][k] * b[k][j]
            row.append(total)
        result.append(row)
    return result


def print_matrix(name, mat):
    print(f"{name}:")
    for row in mat:
        print("  ", row)


def main():
    matrix_a = [
        [1, 2, 3],
        [4, 5, 6],
    ]
    matrix_b = [
        [7, 8],
        [9, 10],
        [11, 12],
    ]

    product = matmul(matrix_a, matrix_b)
    print_matrix("矩阵 A (2x3)", matrix_a)
    print_matrix("矩阵 B (3x2)", matrix_b)
    print_matrix("乘积 A × B (2x2)", product)


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-loop-basics',
      '/文档/课程示例/loop_basics.py',
      '2026-12-25T11:05:00.000Z',
      `"""循环结构基础：九九乘法表与流程控制。"""


def print_multiplication_table(size=9):
    print(f"=== {size}×{size} 乘法表 ===")
    for i in range(1, size + 1):
        row_items = []
        for j in range(1, i + 1):
            row_items.append(f"{j}x{i}={i * j}")
        print("  ".join(row_items))


def main():
    print_multiplication_table(9)

    print("\\n跳过 3 的倍数示例:")
    kept = []
    for num in range(1, 16):
        if num % 3 == 0:
            continue
        kept.append(num)
    print("保留的数字:", kept)


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-dict-counter',
      '/文档/课程示例/dict_counter.py',
      '2026-12-24T17:22:00.000Z',
      `"""使用字典统计词频。"""


def count_words(words):
    counter = {}
    for word in words:
        key = word.lower()
        if key in counter:
            counter[key] = counter[key] + 1
        else:
            counter[key] = 1
    return counter


def main():
    sample_words = [
        "Python", "Windows", "Code", "python", "Demo",
        "Algorithm", "Python", "Code", "demo", "Fluent",
    ]
    freq = count_words(sample_words)

    print("词频统计结果:")
    for key in sorted(freq.keys()):
        bar = "*" * freq[key]
        print(f"  {key:<10}: {freq[key]} {bar}")

    print("不同单词数量:", len(freq))
    print("总词数:", sum(freq.values()))


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-decorator-intro',
      '/文档/课程示例/decorator_intro.py',
      '2026-12-23T14:15:00.000Z',
      `"""Python 装饰器（Decorator）入门示例。"""


def trace_call(func):
    """在函数调用前后打印日志信息。"""
    def wrapper(*args, **kwargs):
        print(f"[调用前] {func.__name__}{args}")
        result = func(*args, **kwargs)
        print(f"[调用后] {func.__name__} -> {result}")
        return result
    return wrapper


@trace_call
def add(a, b):
    return a + b


@trace_call
def power(base, exp):
    return base ** exp


def main():
    s = add(18, 24)
    p = power(2, 8)
    print(f"汇总结果: {s} + {p} = {s + p}")


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-sample-script',
      '/下载/sample_script.py',
      '2026-12-28T08:02:00.000Z',
      `"""温度单位换算示例脚本（摄氏度 <-> 华氏度）。"""


def c_to_f(celsius):
    return round(celsius * 9 / 5 + 32, 1)


def f_to_c(fahrenheit):
    return round((fahrenheit - 32) * 5 / 9, 1)


def main():
    temps_c = [0, 15, 22, 30, 37, 100]
    print("=== 摄氏度转华氏度对照表 ===")
    for c in temps_c:
        f = c_to_f(c)
        print(f"  {c:>3} °C  ->  {f:>5} °F")

    print("\\n反向校验:")
    check_f = 77
    print(f"  {check_f} °F  ->  {f_to_c(check_f)} °C")


if __name__ == "__main__":
    main()
`
    ),

    makeFile(
      'file-desktop-notes',
      '/桌面/notes.txt',
      '2026-12-28T11:30:00.000Z',
      `欢迎使用文本文档 (.txt)！
你可以在 Python 脚本中使用 open() 对本文件进行读取、覆盖写入或追加内容。

示例提示：
- 读取：with open("notes.txt", "r", encoding="utf-8") as f: ...
- 覆盖：with open("notes.txt", "w", encoding="utf-8") as f: ...
- 追加：with open("notes.txt", "a", encoding="utf-8") as f: ...
`
    ),

    makeFile(
      'file-proj-students',
      '/文档/Python项目/students.txt',
      '2026-12-28T11:32:00.000Z',
      `小明,92
小红,88
小刚,95
小华,79
`
    ),

    makeFile(
      'file-proj-file-io-demo',
      '/文档/Python项目/file_io_demo.py',
      '2026-12-28T11:35:00.000Z',
      `"""文件读写教学示例：演示 open() 的读取(r)、覆盖写入(w)与追加写入(a)。"""


def main():
    # 1. 读取同目录下的 students.txt
    print("=== 1. 读取 students.txt ===")
    with open("students.txt", "r", encoding="utf-8") as f:
        lines = f.readlines()

    scores = []
    for line in lines:
        text = line.strip()
        if not text:
            continue
        name, score_str = text.split(",")
        score = int(score_str)
        scores.append(score)
        print(f"  {name}: {score} 分")

    avg = sum(scores) / len(scores)
    print(f"平均分: {avg:.1f}\\n")

    # 2. 使用 "w" 模式覆盖写入新文件（不存在时自动创建）
    report_path = "demo_output.txt"
    with open(report_path, "w", encoding="utf-8") as f:
        f.write("=== 班级成绩报告 ===\\n")
        f.write(f"学生人数: {len(scores)}\\n")
        f.write(f"平均成绩: {avg:.1f}\\n")

    # 3. 使用 "a" 模式向文件末尾追加内容
    with open(report_path, "a", encoding="utf-8") as f:
        f.write(f"最高成绩: {max(scores)}\\n")
        f.write("状态: 写入与追加演示完成！\\n")

    # 4. 重新读取 demo_output.txt 验证结果
    print("=== 2. demo_output.txt 最新内容 ===")
    with open(report_path, "r", encoding="utf-8") as f:
        print(f.read())

    print("提示：可在左侧文件栏或文件资源管理器中双击打开 demo_output.txt 查看！")


if __name__ == "__main__":
    main()
`
    ),
  ];
}

function isValidNodeShape(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (typeof raw.path !== 'string' || typeof raw.name !== 'string') return false;
  if (raw.type !== 'folder' && raw.type !== 'file') return false;

  const trimmedName = raw.name.trim();
  if (!trimmedName || trimmedName === '.' || trimmedName === '..' || ILLEGAL_NAME_RE.test(trimmedName)) {
    return false;
  }

  const normalized = normalizePath(raw.path);
  if (normalized === '/') return false;
  const segments = normalized.slice(1).split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || ILLEGAL_NAME_RE.test(seg)) {
      return false;
    }
  }

  if (raw.type === 'file' && !ALLOWED_EXTS.has(getFileExt(getBaseName(normalized)))) {
    return false;
  }
  return true;
}

const TXT_SEED_FLAG_KEY = 'win11_demo_vfs_txt_seeded_v1';

function ensureRequiredFolders(nodes) {
  const existingPaths = new Set(nodes.map((n) => n.path));
  const defaults = createDefaultEntries().filter((n) => n.type === 'folder');
  for (const folder of defaults) {
    if (!existingPaths.has(folder.path)) {
      nodes.push(cloneNode(folder));
      existingPaths.add(folder.path);
    }
  }
  return nodes;
}

function seedTeachingTxtSamplesOnce(nodes) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    if (window.localStorage.getItem(TXT_SEED_FLAG_KEY) === '1') return false;
    const targets = new Set([
      '/桌面/notes.txt',
      '/文档/Python项目/students.txt',
      '/文档/Python项目/file_io_demo.py',
    ]);
    const existingPaths = new Set(nodes.map((n) => n.path));
    let changed = false;
    for (const entry of createDefaultEntries()) {
      if (targets.has(entry.path) && !existingPaths.has(entry.path)) {
        nodes.push(cloneNode(entry));
        existingPaths.add(entry.path);
        changed = true;
      }
    }
    window.localStorage.setItem(TXT_SEED_FLAG_KEY, '1');
    return changed;
  } catch {
    return false;
  }
}

function loadFromStorage() {
  if (memoryFallback) {
    return memoryFallback.map(cloneNode);
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const clean = parsed
            .filter(isValidNodeShape)
            .map((item) => {
              const path = normalizePath(item.path);
              const name = getBaseName(path);
              if (item.type === 'folder') {
                return {
                  id: item.id || nextId('dir'),
                  name,
                  path,
                  type: 'folder',
                  ext: '',
                  size: 0,
                  modified: typeof item.modified === 'string' ? item.modified : nowIso(),
                };
              }
              const content = typeof item.content === 'string' ? item.content : '';
              return {
                id: item.id || nextId('file'),
                name,
                path,
                type: 'file',
                ext: getFileExt(name),
                size: byteSize(content),
                modified: typeof item.modified === 'string' ? item.modified : nowIso(),
                content,
              };
            })
            .filter((n) => n.path !== '/');
          // Deduplicate by normalized path (keep last valid entry).
          const byPath = new Map();
          for (const node of clean) {
            byPath.set(node.path, node);
          }
          const loaded = ensureRequiredFolders(Array.from(byPath.values()));
          if (seedTeachingTxtSamplesOnce(loaded)) {
            saveToStorage(loaded);
          }
          return loaded;
        }
      }
    }
  } catch {
    // Storage disabled or corrupted: fall through to defaults.
  }
  const defaults = createDefaultEntries();
  saveToStorage(defaults);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TXT_SEED_FLAG_KEY, '1');
    }
  } catch {
    // Ignore storage flag errors in fallback mode.
  }
  return defaults;
}

function saveToStorage(nodes) {
  memoryFallback = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nodes));
      return;
    }
  } catch {
    // Fallback cleanly to in-memory storage.
  }
  memoryFallback = nodes.map(cloneNode);
}

function getNodes() {
  if (!vfsNodes) {
    vfsNodes = loadFromStorage();
  }
  return vfsNodes;
}

function commit(type, path, extra = {}) {
  saveToStorage(getNodes());
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(VFS_EVENTS, {
        detail: { type, path, ...extra },
      })
    );
  }
}

function compareNodes(a, b) {
  if (a.type !== b.type) {
    return a.type === 'folder' ? -1 : 1;
  }
  return collator.compare(a.name, b.name);
}

function findNodeIndex(path) {
  const norm = normalizePath(path);
  return getNodes().findIndex((n) => n.path === norm);
}

function ensureFolderExists(dirPath) {
  const norm = normalizePath(dirPath);
  if (norm === '/') return;
  const idx = findNodeIndex(norm);
  if (idx >= 0) {
    if (getNodes()[idx].type !== 'folder') {
      throw new Error(`目标路径不是文件夹：${norm}`);
    }
    return;
  }
  const parent = getParentPath(norm);
  if (parent && parent !== '/') {
    ensureFolderExists(parent);
  }
  getNodes().push({
    id: nextId('dir'),
    name: getBaseName(norm),
    path: norm,
    type: 'folder',
    ext: '',
    size: 0,
    modified: nowIso(),
  });
}

function hasNameConflict(dirPath, candidateName, ignorePath = null) {
  const targetDir = normalizePath(dirPath);
  const lower = candidateName.toLowerCase();
  return getNodes().some((node) => {
    if (ignorePath && node.path === ignorePath) return false;
    return getParentPath(node.path) === targetDir && node.name.toLowerCase() === lower;
  });
}

/**
 * List direct children of a folder sorted with folders first using natural zh-CN order.
 * @param {string} dirPath
 * @returns {Array<{id: string, name: string, path: string, type: 'folder'|'file', ext: string, size: number, modified: string, content?: string}>}
 */
export function listDir(dirPath) {
  const norm = normalizePath(dirPath);
  if (norm !== '/') {
    const dir = getNode(norm);
    if (!dir || dir.type !== 'folder') return [];
  }
  return getNodes()
    .filter((node) => getParentPath(node.path) === norm)
    .sort(compareNodes)
    .map(cloneNode);
}

/**
 * Look up a node by path. Returns a synthetic folder node for root "/".
 * @param {string} path
 * @returns {object|null}
 */
export function getNode(path) {
  const norm = normalizePath(path);
  if (norm === '/') {
    return {
      id: 'root',
      name: '本地磁盘 (C:)',
      path: '/',
      type: 'folder',
      ext: '',
      size: 0,
      modified: '2026-12-20T09:00:00.000Z',
    };
  }
  const idx = findNodeIndex(norm);
  return idx >= 0 ? cloneNode(getNodes()[idx]) : null;
}

/**
 * Read UTF-8 text content from a Python file.
 * @param {string} path
 * @returns {string|null}
 */
export function readFile(path) {
  const node = getNode(path);
  if (!node || node.type !== 'file') return null;
  return node.content;
}

/**
 * Update an existing .py file or create it (including missing parent folders).
 * @param {string} path
 * @param {string} content
 * @returns {object}
 */
export function writeFile(path, content) {
  const raw = normalizePath(path);
  if (raw === '/') {
    throw new Error('无效的文件路径');
  }
  const dirPath = getParentPath(raw);
  const validatedName = validateBaseName(getBaseName(raw), true);
  const targetPath = joinPath(dirPath, validatedName);
  const text = typeof content === 'string' ? content : String(content ?? '');

  const idx = findNodeIndex(targetPath);
  if (idx >= 0) {
    const existing = getNodes()[idx];
    if (existing.type !== 'file') {
      throw new Error(`同名文件夹已存在：${targetPath}`);
    }
    existing.content = text;
    existing.size = byteSize(text);
    existing.modified = nowIso();
    commit('write', existing.path);
    return cloneNode(existing);
  }

  ensureFolderExists(dirPath);
  const node = {
    id: nextId('file'),
    name: validatedName,
    path: targetPath,
    type: 'file',
    ext: getFileExt(validatedName),
    size: byteSize(text),
    modified: nowIso(),
    content: text,
  };
  getNodes().push(node);
  commit('create', node.path);
  return cloneNode(node);
}

/**
 * Create a new Python (.py) or plain text (.txt) file inside dirPath.
 * Automatically appends .py when no extension is provided and rejects other extensions.
 * @param {string} dirPath
 * @param {string} name
 * @param {string} [content='']
 * @returns {object}
 */
export function createFile(dirPath, name, content = '') {
  const normDir = normalizePath(dirPath);
  const dirNode = getNode(normDir);
  if (!dirNode || dirNode.type !== 'folder') {
    throw new Error(`目标文件夹不存在：${normDir}`);
  }

  const validName = validateBaseName(name, true);
  if (hasNameConflict(normDir, validName)) {
    throw new Error(`"${validName}" 已存在，请更换文件名`);
  }

  const text = typeof content === 'string' ? content : String(content ?? '');
  const node = {
    id: nextId('file'),
    name: validName,
    path: joinPath(normDir, validName),
    type: 'file',
    ext: getFileExt(validName),
    size: byteSize(text),
    modified: nowIso(),
    content: text,
  };
  getNodes().push(node);
  commit('create', node.path);
  return cloneNode(node);
}

/**
 * Create a new folder inside dirPath.
 * @param {string} dirPath
 * @param {string} name
 * @returns {object}
 */
export function createFolder(dirPath, name) {
  const normDir = normalizePath(dirPath);
  const dirNode = getNode(normDir);
  if (!dirNode || dirNode.type !== 'folder') {
    throw new Error(`目标文件夹不存在：${normDir}`);
  }

  const validName = validateBaseName(name, false);
  if (hasNameConflict(normDir, validName)) {
    throw new Error(`文件夹 "${validName}" 已存在，请更换名称`);
  }

  const node = {
    id: nextId('dir'),
    name: validName,
    path: joinPath(normDir, validName),
    type: 'folder',
    ext: '',
    size: 0,
    modified: nowIso(),
  };
  getNodes().push(node);
  commit('create', node.path);
  return cloneNode(node);
}

/**
 * Rename a file or folder. Files keep/enforce .py or .txt extension; system roots cannot be renamed.
 * @param {string} path
 * @param {string} newName
 * @returns {object}
 */
export function renameNode(path, newName) {
  const norm = normalizePath(path);
  if (PROTECTED_PATHS.has(norm)) {
    throw new Error('系统默认目录不支持重命名');
  }
  const idx = findNodeIndex(norm);
  if (idx < 0) {
    throw new Error(`找不到目标项目：${norm}`);
  }

  const target = getNodes()[idx];
  const validName = validateBaseName(newName, target.type === 'file');
  const parent = getParentPath(norm);
  const newPath = joinPath(parent, validName);

  if (newPath === norm) {
    return cloneNode(target);
  }
  if (hasNameConflict(parent, validName, norm)) {
    throw new Error(`"${validName}" 已存在，请使用其他名称`);
  }

  const oldPrefix = `${norm}/`;
  const modified = nowIso();
  target.name = validName;
  target.path = newPath;
  target.ext = target.type === 'file' ? getFileExt(validName) : '';
  target.modified = modified;

  if (target.type === 'folder') {
    for (const node of getNodes()) {
      if (node.path.startsWith(oldPrefix)) {
        node.path = `${newPath}${node.path.slice(norm.length)}`;
      }
    }
  }

  commit('rename', newPath, { oldPath: norm, newPath });
  return cloneNode(target);
}

/**
 * Delete a file or folder (including descendants). Refuses deleting root or system roots.
 * @param {string} path
 * @returns {boolean}
 */
export function deleteNode(path) {
  const norm = normalizePath(path);
  if (PROTECTED_PATHS.has(norm)) {
    return false;
  }
  const nodes = getNodes();
  const idx = nodes.findIndex((n) => n.path === norm);
  if (idx < 0) {
    return false;
  }
  const target = nodes[idx];
  const oldPrefix = `${norm}/`;
  vfsNodes = nodes.filter((n) => n.path !== norm && !(target.type === 'folder' && n.path.startsWith(oldPrefix)));
  commit('delete', norm);
  return true;
}

/**
 * Case-insensitive search across all folders and .py files.
 * @param {string} query
 * @returns {Array<object>}
 */
export function searchFiles(query) {
  if (typeof query !== 'string') return [];
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matches = [];
  for (const node of getNodes()) {
    const nameLower = node.name.toLowerCase();
    const pathLower = node.path.toLowerCase();
    let score = 0;
    if (nameLower === q) score = 4;
    else if (nameLower.startsWith(q)) score = 3;
    else if (nameLower.includes(q)) score = 2;
    else if (pathLower.includes(q)) score = 1;

    if (score > 0) {
      matches.push({ score, node });
    }
  }

  matches.sort((a, b) => {
    if (a.score !== b.score) return b.score - a.score;
    return compareNodes(a.node, b.node);
  });

  return matches.map((m) => cloneNode(m.node));
}

/**
 * Return quick-access root entries for Explorer and OS shell navigation.
 * @returns {Array<{label: string, path: string, icon: string}>}
 */
export function getRoots() {
  return SYSTEM_ROOTS.map((r) => ({ ...r }));
}

/**
 * Reset the virtual file system back to its curated default folders and .py samples.
 */
export function resetVFS() {
  vfsNodes = createDefaultEntries();
  commit('reset', '/');
}
