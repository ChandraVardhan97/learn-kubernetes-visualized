import type { Exercise, Lab, LabCheck } from '../data/lab-format';
import { checkable } from '../data/labs';

const site = 'https://learn-k8s.chandubodduluri.com';

/** A guided lab has one check: its own verify steps. */
const checksOf = (exercise: Exercise): LabCheck[] => exercise.checks ?? [{
  text: 'Everything this lab asks for is in place',
  command: exercise.verify.flatMap(step => step.command ?? []).join('\n'),
  hint: 'Go through the steps again. The page of this lab on the site shows what to look for in each output.',
}];

const quote = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

/** Writes check.sh for a lab folder. Each command runs in its own Bash, so a failure inside it counts. */
export function labCheckScript(lab: Lab): string {
  const exercises = lab.exercises.filter(checkable);
  const cases = exercises.map(exercise => [
    `  ${exercise.id})`,
    ...checksOf(exercise).map(check => `    check ${quote(check.text)} ${quote(check.hint)} <<'CHECK'\n${check.command}\nCHECK`),
    '    ;;',
  ].join('\n'));
  return `#!/usr/bin/env bash
# Checks your work in this lab. Nothing is changed and nothing is sent anywhere.
source "$(dirname "$0")/_common.sh"
lab=\${1:-${exercises[0].id}}
failed=0
check() {
  if bash -c "$(cat)" >/dev/null 2>&1; then
    printf '  ok       %s\\n' "$1"
  else
    printf '  not yet  %s\\n           %s\\n' "$1" "$2"
    failed=1
  fi
}
echo "Checking $lab ..."
case "$lab" in
${cases.join('\n')}
  *)
    echo ${quote(`Choose one of: ${exercises.map(exercise => exercise.id).join(', ')}`)} >&2
    exit 2
    ;;
esac
if [ "$failed" = 1 ]; then
  echo 'Not finished yet. Fix it and run this again.'
  exit 1
fi
echo "Done. To tick this lab off on the site, open:"
echo "${site}/labs/$lab/#checked"
`;
}
