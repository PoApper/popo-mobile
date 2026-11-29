#!/usr/bin/env python3
"""usability-blind-tester 로그(JSON)에서 과업별 사용성 지표를 계산해 마크다운 표로 출력한다.

usage: python3 e2e/usability/score.py [runs_dir]   (기본: e2e/output/usability/runs)

지표
- 성공률: success / 전체 시도
- 조작 효율: 기준 최소 조작 수 / 실제 조작 수 (성공한 시도만, 선택기 내부 조작 제외)
- 되돌아가기: backtrack 조작 수
- lostness(Smith, 1996): sqrt((N/S - 1)^2 + (R/N - 1)^2)
    N = 방문한 서로 다른 화면 수, S = 방문한 화면 총수(중복 포함), R = 기준 최소 화면 수
    0에 가까울수록 헤매지 않은 것. 성공한 시도만 계산한다.
"""
import json
import math
import sys
from pathlib import Path

# 기준 경로(e2e/flows/usability/*.yaml 머리말과 같은 값). 앱이 바뀌면 여기와 흐름 머리말을 같이 고친다.
# min_actions: 홈에서 시작한 최소 조작 수(선택기는 여는 조작 1회만 센다)
# min_screens: 최소 화면 수 R(홈 포함, 모달·확인창도 1개로 센다)
GOLDEN = {
    'T1': {'name': '장소 예약', 'min_actions': 10, 'min_screens': 4},
    'T2': {'name': '장비 예약', 'min_actions': 12, 'min_screens': 4},
    'T3a': {'name': '카풀 찾기', 'min_actions': 4, 'min_screens': 3},
    'T3b': {'name': '카풀 모집', 'min_actions': 10, 'min_screens': 3},
    'T4': {'name': '내 일정 확인', 'min_actions': 3, 'min_screens': 2},
    'T5': {'name': '내 정보·계좌', 'min_actions': 3, 'min_screens': 3},
}


def lostness(screens, min_screens):
    if not screens:
        return None
    total = len(screens)
    unique = len(set(screens))
    return math.sqrt((unique / total - 1) ** 2 + (min_screens / unique - 1) ** 2)


def counted_actions(actions):
    return [a for a in actions if not a.get('picker')]


def fmt(value, digits=2):
    return '-' if value is None else f'{value:.{digits}f}'


def main():
    runs_dir = Path(sys.argv[1] if len(sys.argv) > 1 else 'e2e/output/usability/runs')
    runs = []
    for path in sorted(runs_dir.glob('*.json')):
        with path.open(encoding='utf-8') as f:
            runs.append(json.load(f))
    if not runs:
        sys.exit(f'{runs_dir}에 로그(JSON)가 없습니다.')

    rows = []
    issues = []
    for run in runs:
        who = f"{run.get('persona')}/{run.get('platform')}/{run.get('language')}/{run.get('mode')}"
        for task in run.get('tasks', []):
            golden = GOLDEN.get(task['id'])
            actions = counted_actions(task.get('actions', []))
            success = task.get('outcome') == 'success'
            efficiency = lost = None
            if success and golden and actions:
                efficiency = golden['min_actions'] / len(actions)
                lost = lostness(task.get('screens', []), golden['min_screens'])
            rows.append({
                'task': task['id'],
                'who': who,
                'outcome': task.get('outcome'),
                'actions': len(actions),
                'min': golden['min_actions'] if golden else None,
                'efficiency': efficiency,
                'backtracks': sum(1 for a in actions if a.get('backtrack')),
                'lostness': lost,
                'limits': sum(1 for a in task.get('actions', []) if a.get('automation_limit')),
            })
            for issue in task.get('issues', []):
                issues.append({**issue, 'task': task['id'], 'who': who})

    print('## 과업별 지표\n')
    print('| 과업 | 페르소나/플랫폼/언어/모드 | 결과 | 조작 수 | 최소 | 조작 효율 | 되돌아가기 | lostness | 자동화 한계 |')
    print('|---|---|---|---|---|---|---|---|---|')
    for r in sorted(rows, key=lambda r: (r['task'], r['who'])):
        print(f"| {r['task']} | {r['who']} | {r['outcome']} | {r['actions']} | {r['min'] or '-'} | "
              f"{fmt(r['efficiency'])} | {r['backtracks']} | {fmt(r['lostness'])} | {r['limits']} |")

    print('\n## 과업별 성공률\n')
    print('| 과업 | 이름 | 성공 / 시도 |')
    print('|---|---|---|')
    for task_id, golden in GOLDEN.items():
        # aborted(기기 연결 등 환경 문제로 중단)는 시도로 세지 않는다.
        tries = [r for r in rows if r['task'] == task_id and r['outcome'] != 'aborted']
        ok = sum(1 for r in tries if r['outcome'] == 'success')
        print(f"| {task_id} | {golden['name']} | {ok} / {len(tries)} |")

    order = {'상': 0, '중': 1, '하': 2}
    print('\n## 이슈 (심각도순)\n')
    print('| 심각도 | 휴리스틱 | 과업 | 화면 | 내용 | 발견 |')
    print('|---|---|---|---|---|---|')
    for i in sorted(issues, key=lambda i: (order.get(i.get('severity'), 9), i['task'])):
        print(f"| {i.get('severity')} | {i.get('heuristic')} | {i['task']} | {i.get('screen')} | "
              f"{i.get('description')} | {i['who']} |")


if __name__ == '__main__':
    main()
