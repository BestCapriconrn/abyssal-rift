import { ClassId } from '../types';
export const SPECIALIZATIONS: Record<ClassId,{id:string;name:string;skill:string;desc:string}> = {
  barbarian:{id:'breaker',name:'破阵重锤',skill:'崩山重锤',desc:'普攻积攒锤劲。右键消耗锤劲，向前砸出震波；每层提高 60% 伤害，最多三层。'},
  sorcerer:{id:'conduit',name:'雷链导体',skill:'奔雷导体',desc:'右键释放连锁雷击。普攻充能，满三层时下一次雷击翻倍并返还消耗。'},
  rogue:{id:'trapper',name:'伏击猎手',skill:'裂刃地雷',desc:'在光标处布雷。普攻充填火药，满三层时下一枚地雷会在周围布下两枚小地雷。'},
};
