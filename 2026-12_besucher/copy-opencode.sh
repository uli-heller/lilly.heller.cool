#!/bin/sh

OPENCODE="${HOME}/shared-with-opencode/survey"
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
	sed -i -e "s/survey-styling.css/survey-styling-dp.css/g" "${f}"
	sed -i -e "s/survey-styling.js/survey-styling-dp.js/g" "${f}"
    }
  else
    echo "Skipping '${f}'"
  fi
done
