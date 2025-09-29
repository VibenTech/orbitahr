// React Quill compatibility fix for React 19
// This polyfill adds the missing findDOMNode method

import ReactDOM from 'react-dom'

// Check if findDOMNode exists, if not, add a polyfill
if (!(ReactDOM as any).findDOMNode) {
  (ReactDOM as any).findDOMNode = function(instance: any) {
    if (instance == null) {
      return null
    }
    
    // If it's a DOM element, return it
    if (instance.nodeType === 1) {
      return instance
    }
    
    // If it's a React component instance, try to get the DOM node
    if (instance._reactInternalFiber || instance._reactInternalInstance) {
      const fiber = instance._reactInternalFiber || instance._reactInternalInstance
      if (fiber && fiber.stateNode) {
        return fiber.stateNode
      }
    }
    
    // Fallback: try to find the DOM node using modern React methods
    if (instance.getDOMNode) {
      return instance.getDOMNode()
    }
    
    // Last resort: return null
    return null
  }
}

export default ReactDOM
