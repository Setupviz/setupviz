// Valid choices on the three optional questions, including skipped answers.
const choices = {
  grip: ['', 'palm', 'claw', 'fingertip', 'unsure'],
  hand: ['', 'small', 'medium', 'large', 'unsure'],
  use: ['', 'gaming', 'work', 'both']
};

export function validAnswer(key, value){
  return choices[key].includes(value);
}

export function readAnswers(read){
  var answers = {};
  Object.keys(choices).forEach(function(key){
    var value = read(key);
    answers[key] = validAnswer(key, value) ? value : '';
  });
  return answers;
}
