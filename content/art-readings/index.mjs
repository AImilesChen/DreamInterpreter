import en from './en.json' with {type:'json'};
import zh from './zh.json' with {type:'json'};
import es from './es.json' with {type:'json'};
import de from './de.json' with {type:'json'};
import pt from './pt.json' with {type:'json'};
import fr from './fr.json' with {type:'json'};
import ja from './ja.json' with {type:'json'};

export const readings={en,zh,es,de,pt,fr,ja};

// Select other stories by shared moments, including contrasts such as arriving vs. leaving.
export const related={
  train:['maze','island','stranded'], koi:['jungle','lotus','lake'], door:['maze','forest','canyon'],
  aurora:['eclipse','whale','glacier'], house:['moon','hot-air-balloon','orbit-town'],
  lighthouse:['cave','mountain','castle'], eclipse:['aurora','clock','moon'], boat:['island','reef','forest'],
  forest:['island','door','castle'], clock:['eclipse','comet','train'], jellyfish:['lake','hot-air-balloon','volcano'],
  mountain:['river','lighthouse','glacier'], butterfly:['reef','meadow','snake'], castle:['forest','cave','jungle'],
  snake:['butterfly','oasis','stream'], comet:['house','eclipse','hot-air-balloon'], window:['lake','river','moon'],
  'hot-air-balloon':['volcano','spaceship','comet'], maze:['train','door','canyon'], lotus:['koi','forest','jungle'],
  whale:['aurora','glacier','jellyfish'], stairs:['field','meadow','orbit-town'], teeth:['train','stream','butterfly'],
  river:['mountain','swamp','valley'], meadow:['butterfly','reef','stairs'], field:['stairs','desert','prairie'],
  desert:['oasis','prairie','field'], cave:['lighthouse','castle','stream'], island:['maze','train','boat'],
  valley:['canyon','cliff','house'], lake:['jellyfish','window','koi'], reef:['meadow','butterfly','boat'],
  cliff:['glacier','valley','whale'], glacier:['cliff','aurora','volcano'], oasis:['desert','snake','forest'],
  canyon:['valley','door','maze'], jungle:['lotus','castle','koi'], prairie:['desert','island','stranded'],
  stream:['teeth','snake','cave'], swamp:['river','prairie','window'], volcano:['hot-air-balloon','aurora','glacier'],
  stranded:['spaceship','train','river'], 'orbit-town':['spaceship','stairs','house'],
  spaceship:['stranded','orbit-town','hot-air-balloon'], moon:['house','eclipse','window']
};
export const labels={
  en:['Dream Art','The dream','Dream interpretation','A question to take with you','More illustrated dreams','Interpret my dream','Anonymized dream account. Illustration by Dream Interpreter.','Dream dictionary'],
  zh:['梦境艺术','梦境故事','梦境解读','留给你的问题','更多梦境故事','解读我的梦','故事根据匿名梦境整理，配图由 Dream Interpreter 制作。','梦境词典'],
  es:['Arte de los sueños','El sueño','Interpretación del sueño','Una pregunta para ti','Más sueños ilustrados','Interpretar mi sueño','Relato anónimo. Ilustración de Dream Interpreter.','Diccionario de sueños'],
  de:['Traumkunst','Der Traum','Traumdeutung','Eine Frage für dich','Weitere illustrierte Träume','Meinen Traum deuten','Anonymisierter Traumbericht. Illustration von Dream Interpreter.','Traumlexikon'],
  pt:['Arte dos sonhos','O sonho','Interpretação do sonho','Uma pergunta para você','Mais sonhos ilustrados','Interpretar meu sonho','Relato anônimo. Ilustração de Dream Interpreter.','Dicionário dos sonhos'],
  fr:['Art onirique','Le rêve','Interprétation du rêve','Une question à méditer','D’autres rêves illustrés','Interpréter mon rêve','Récit anonymisé. Illustration de Dream Interpreter.','Dictionnaire des rêves'],
  ja:['夢アート','夢の内容','夢の解釈','自分に問いかけてみる','絵で読むほかの夢','自分の夢を読み解く','匿名の体験談をもとにしています。イラストは Dream Interpreter が制作しました。','夢辞典']
};
