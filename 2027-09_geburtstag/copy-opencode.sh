#!/bin/sh

OPENCODE="${HOME}/shared-with-opencode/quiz"
find . -type f|while read -r f; do
  if [ -e "${OPENCODE}/${f}" ]; then
    cp -v "${OPENCODE}/${f}" "${f}"
    APPLY_STYLING=  
    case "${f}" in
	*.html)
	    APPLY_STYLING=y
	    ;;
    esac
    test -n "${APPLY_STYLING}" && {
	sed -i -e "s/quiz-styling.css/quiz-styling-dp.css/g" "${f}"
	sed -i -e "s/quiz-styling.js/quiz-styling-dp.js/g" "${f}"
    }
  else
    echo "Skipping '${f}'"
  fi
done
